// ci/deploy.groovy
/*
Purpose: DRY the Docker build + push + health-gated deploy shared by the per-env Jenkinsfiles
         (staging.jenkinsfile, prod.jenkinsfile). Loaded via `load 'ci/deploy.groovy'`,
         so all build/push/deploy logic lives here exactly once and the pipelines cannot drift
         (e.g. the earlier bug where staging mounted the prod uploads directory).
Authentication/Authorization Requirements: N/A (pipeline helper, runs on the Jenkins agent)

Expected Request Information (<r> indicates a required field):
- cfg (Map, required): image, deployEnv, apiUrl, container, tempPort, realPort, uploadsDir, network

Expected Response Information:
- return N/A (side effects: images built/pushed; candidate health-checked; live swap or rollback)
*/


// Build an immutable, build-numbered image tag with BuildKit. The Jenkins
// agent image provides the buildx plugin, and --load makes the result available
// to the Docker Engine for the later push/pull/deploy steps.
void buildImage(Map cfg) {
    sh "docker buildx build --pull --load . -t \"${cfg.image}:${env.BUILD_NUMBER}\" --build-arg DEPLOY_ENV=${cfg.deployEnv} --build-arg VITE_API_URL=${cfg.apiUrl} --build-arg VITE_ENABLE_ANALYTICS=${cfg.analytics ? 'true' : 'false'}"
}

// Push the build-numbered image to the registry.
void pushImage(Map cfg) {
    sh "docker push ${cfg.image}:${env.BUILD_NUMBER}"
}

// Health-gated deploy: start the new build as a candidate on a temp port, health
// check it before touching the live container, swap only if healthy, and roll
// back to :last-good if the post-swap verification fails. A broken build never
// takes the site down — the previous working container keeps serving.
void healthGatedDeploy(Map cfg) {
    def newImage = "${cfg.image}:${env.BUILD_NUMBER}"
    def lastGoodImage = "${cfg.image}:last-good"
    def netFlag = cfg.network ? "--network iuga-server-config_default" : ""
    // Forward the deployment-specific secret under its own runtime name so the
    // app can select it by DEPLOY_ENV (backend/http/session.js).
    if (!(cfg.deployEnv in ['staging', 'production'])) {
        error("deployEnv must be staging or production, got '${cfg.deployEnv}'")
    }
    def secretEnv = cfg.deployEnv == 'staging' ? 'SESSION_SECRET_STAGING' : 'SESSION_SECRET_PROD'
    // Discord values are forwarded only where cfg.discordPublicKey is set.
    // The app mounts the Discord endpoint only when DISCORD_PUBLIC_KEY is non-empty.
    def discordEnv = cfg.discordPublicKey ? (
      '-e DISCORD_PUBLIC_KEY="$DISCORD_PUBLIC_KEY" \\\n' +
      '        -e DISCORD_BOT_TOKEN="$DISCORD_BOT_TOKEN" \\\n' +
      '        -e DISCORD_OFFICER_ROLE_ID="$DISCORD_OFFICER_ROLE_ID" \\\n' +
      '        -e DISCORD_MOD_ROLE_ID="$DISCORD_MOD_ROLE_ID" \\\n' +
      '        -e DISCORD_IUGA_OFFICER_ROLE_ID="$DISCORD_IUGA_OFFICER_ROLE_ID" \\\n' +
      '        -e DISCORD_APPROVAL_CHANNEL_ID="$DISCORD_APPROVAL_CHANNEL_ID" \\\n' +
      '        -e DISCORD_RSO_APPROVAL_CHANNEL_ID="$DISCORD_RSO_APPROVAL_CHANNEL_ID" \\\n' +
      '        -e DISCORD_ANNOUNCEMENT_CHANNEL_ID="$DISCORD_ANNOUNCEMENT_CHANNEL_ID" \\\n' +
      '        '
    ) : ''
    sh """
    CANDIDATE="${cfg.container}-candidate"
    CONTAINER="${cfg.container}"
    DEPLOY_START=\$(date +%s)

    # Exit 0 when the app inside the container answers /readyz on its own port.
    health_check() {
      docker exec "\$1" node -e 'fetch("http://127.0.0.1:7777/readyz").then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))'
    }

    # Start an app container on a loopback-only host port. Pass "live" as the fourth argument
    # for a container that serves traffic: only it gets the Discord IDs, so only it registers
    # slash commands, and a candidate that fails its health check never changes Discord.
    run_app() {
      LIVE_ENV=""
      if [ "\$4" = "live" ]; then LIVE_ENV="-e DISCORD_APP_ID -e DISCORD_GUILD_ID"; fi
      docker run -d --name "\$1" -p "127.0.0.1:\$2:7777" \\
        \$LIVE_ENV \\
        -e DEPLOY_ENV=${cfg.deployEnv} \\
        -e DB_URI="\$DB_URI" \\
        -e ${secretEnv}="\$${secretEnv}" \\
        -e SHOP_MANUAL_CHECKOUT_EXPOSED="\${5:-false}" \\
        -e SHOP_FINALS_OPENS_AT -e SHOP_FINALS_CLOSES_AT \\
        ${discordEnv}-v ${cfg.uploadsDir}:/app/backend/public/uploads \\
        ${netFlag}\\
        "\$3"
    }

    docker pull "${newImage}"
    docker rm -f "\${CANDIDATE}" || true
    run_app "\${CANDIDATE}" ${cfg.tempPort} "${newImage}" candidate ${cfg.shopManualCheckout ? 'true' : 'false'}
    echo "[timing] candidate container started"

    # Wait up to 180s for the candidate to pass a health check (app + DB).
    HEALTHY=0
    for i in \$(seq 1 60); do
      if health_check "\${CANDIDATE}"; then
        HEALTHY=1
        break
      fi
      sleep 3
    done

    if [ "\${HEALTHY}" != "1" ]; then
      echo "New build failed health check. Keeping the previous working build."
      echo "Candidate container logs (last 100 lines):"
      docker logs --tail 100 "\${CANDIDATE}" || true
      docker rm -f "\${CANDIDATE}" || true
      exit 1
    fi
    echo "[timing] candidate passed health check after \$(( \$(date +%s) - DEPLOY_START ))s"

    # Healthy: swap the candidate onto the real port and retire the old container.
    docker rm -f "\${CONTAINER}" || true
    docker rm -f "\${CANDIDATE}"
    run_app "\${CONTAINER}" ${cfg.realPort} "${newImage}" live ${cfg.shopManualCheckout ? 'true' : 'false'}
    echo "[timing] live container swapped to port ${cfg.realPort}"

    # Verify the promoted container; roll back to last-good if it fails.
    PROMOTED_OK=0
    for i in \$(seq 1 10); do
      if health_check "\${CONTAINER}"; then
        PROMOTED_OK=1
        break
      fi
      sleep 3
    done

    if [ "\${PROMOTED_OK}" != "1" ]; then
      echo "Promoted build failed verification. Rolling back to last-good."
      docker rm -f "\${CONTAINER}" || true
      docker pull "${lastGoodImage}" || true
      # The last-good image may still sell merch. Rollbacks never take payments.
      run_app "\${CONTAINER}" ${cfg.realPort} "${lastGoodImage}" live false
      exit 1
    fi
    echo "[timing] promoted container verified; total deploy time \$(( \$(date +%s) - DEPLOY_START ))s"
    """
}

// After a successful deploy, record the build as the last known good image so a
// future deploy can roll back to it. Caller must provide dockerhub credentials.
void tagLastGood(Map cfg) {
    sh """
    docker tag "${cfg.image}:${env.BUILD_NUMBER}" "${cfg.image}:last-good"
    docker push "${cfg.image}:last-good"
    """
}

return this
