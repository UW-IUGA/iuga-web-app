/*
Purpose: Draw one garment in 3D from its product photos, so it can be turned.

The front and back are the real product photos laid onto a shape fitted to their outlines. The sides and depth
are estimates, because no photo shows them.
*/
import { FRAGMENT_SHADER, MODEL_HEIGHT, VERTEX_SHADER } from "./garmentShaders";

// How much of the tile the garment fills.
const FIT = 0.8;
const MAX_PIXEL_RATIO = 2;

const DEGREE = Math.PI / 180;
const REST_YAW = -20 * DEGREE;
const REST_PITCH = 5 * DEGREE;
const FOLLOW_YAW = 34 * DEGREE;
const FOLLOW_PITCH = 12 * DEGREE;
const HINT_YAW = 46 * DEGREE;
const HINT_MS = 520;
const STIFFNESS = 90;
const DAMPING = 17;

async function loadGarment(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not load ${url}`);
    const file = await response.arrayBuffer();
    const jsonLength = new DataView(file).getUint32(12, true);
    const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, jsonLength)));
    const start = 28 + jsonLength;
    const [position, normal, index, paint] = gltf.accessors.map((accessor) => {
        const { byteOffset, byteLength } = gltf.bufferViews[accessor.bufferView];
        return { ...accessor, bytes: new Uint8Array(file, start + byteOffset, byteLength) };
    });
    return { position, normal, index, paint };
}

async function loadPhoto(src) {
    const photo = new Image();
    photo.src = src;
    await photo.decode();
    return photo;
}

function createProgram(gl) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX_SHADER], [gl.FRAGMENT_SHADER, FRAGMENT_SHADER]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    return program;
}

function addTexture(gl, unit, image) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const sharper = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharper) gl.texParameteri(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 8);
}

// Browsers allow a page only a few drawing contexts, so each is given back as soon as it is not needed.
const releaseContext = (gl) => gl.getExtension("WEBGL_lose_context")?.loseContext();

/*
 * @behavior Draws the garment into `host`, showing the front.
 * @param host — the element to fill; the drawing follows its size
 * @param model — a garment's `model` entry from garments.js
 * @param onLost — called when the browser takes the drawing away; the caller must then call destroy()
 * @returns controls for the drawing
 * @exceptions rejects when the browser cannot draw it or a file fails to load
 */
export async function createGarmentRenderer({ host, model, onLost }) {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
    if (!gl) throw new Error("WebGL is unavailable");
    try {
        return await startDrawing({ canvas, gl, host, model, onLost });
    } catch (error) {
        releaseContext(gl);
        throw error;
    }
}

async function startDrawing({ canvas, gl, host, model, onLost }) {
    const [garment, front, back] = await Promise.all([loadGarment(model.url), loadPhoto(model.front.url), loadPhoto(model.back.url)]);
    const program = createProgram(gl);
    gl.useProgram(program);
    const uniform = (name) => gl.getUniformLocation(program, name);

    const attribute = (name, { bytes }) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
        const location = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
    };
    attribute("aPosition", garment.position);
    attribute("aNormal", garment.normal);
    if (garment.paint) attribute("aPaint", garment.paint);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, garment.index.bytes, gl.STATIC_DRAW);

    const wide = ((garment.position.max[0] - garment.position.min[0]) / MODEL_HEIGHT) * model.slim[0];
    gl.uniform3fv(uniform("uSlim"), model.slim);
    gl.uniform2fv(uniform("uNeck"), model.neck ?? [0, 0]);
    gl.uniform1f(uniform("uLift"), model.lift ?? 1);
    gl.uniform1f(uniform("uSheen"), model.sheen ?? 0);
    gl.uniform1f(uniform("uKnit"), model.knit ?? 0);
    gl.uniform1f(uniform("uRelief"), model.relief ?? 0);
    gl.uniform1f(uniform("uBackBand"), model.backBand ?? 0);
    gl.uniform3fv(uniform("uHood"), model.hood ?? [0, 0, 0]);
    [["uFront", front, model.front], ["uBack", back, model.back]].forEach(([name, photo, fit], unit) => {
        addTexture(gl, unit, photo);
        gl.uniform1i(uniform(name), unit);
        const { naturalWidth: w, naturalHeight: h } = photo;
        gl.uniform4f(uniform(`${name}Fit`), fit.x / w, (fit.y + fit.h / 2) / h, fit.w / MODEL_HEIGHT / w, fit.h / MODEL_HEIGHT / h);
    });
    gl.enable(gl.DEPTH_TEST);

    const uniforms = { tile: uniform("uTile"), yaw: uniform("uYaw"), pitch: uniform("uPitch") };
    const yaw = { value: REST_YAW, speed: 0 };
    const pitch = { value: REST_PITCH, speed: 0 };
    let turns = 0;
    let lean = { yaw: REST_YAW, pitch: REST_PITCH };
    let drag = null;
    let frame = 0;
    let last = 0;
    let hintTimer = 0;

    const draw = () => {
        const scale = Math.min((canvas.width * FIT) / wide, canvas.height * FIT);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform2f(uniforms.tile, canvas.width / scale, canvas.height / scale);
        gl.uniform1f(uniforms.yaw, yaw.value);
        gl.uniform1f(uniforms.pitch, pitch.value);
        gl.drawElements(gl.TRIANGLES, garment.index.count, gl.UNSIGNED_SHORT, 0);
    };

    const settle = (axis, target, seconds) => {
        axis.speed += (STIFFNESS * (target - axis.value) - DAMPING * axis.speed) * seconds;
        axis.value += axis.speed * seconds;
        return Math.abs(target - axis.value) > 0.0005 || Math.abs(axis.speed) > 0.0005;
    };

    const tick = (now) => {
        const seconds = Math.min((now - last) / 1000, 0.032);
        last = now;
        const yawTarget = turns * Math.PI + (drag ?? lean.yaw);
        const isMoving = [settle(yaw, yawTarget, seconds), settle(pitch, lean.pitch, seconds)].some(Boolean);
        draw();
        frame = isMoving ? requestAnimationFrame(tick) : 0;
    };

    const wake = () => {
        if (frame) return;
        last = performance.now();
        frame = requestAnimationFrame(tick);
    };

    const resize = new ResizeObserver(() => {
        const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
        canvas.width = Math.round(host.clientWidth * ratio);
        canvas.height = Math.round(host.clientHeight * ratio);
        draw();
    });
    const handleLost = (event) => {
        event.preventDefault();
        onLost();
    };
    canvas.addEventListener("webglcontextlost", handleLost);
    host.append(canvas);
    resize.observe(host);

    const rest = () => {
        lean = { yaw: REST_YAW, pitch: REST_PITCH };
        wake();
    };

    return {
        /* x and y run from -1 to 1 across the tile. */
        follow(x, y) {
            clearTimeout(hintTimer);
            lean = { yaw: x * FOLLOW_YAW, pitch: y * FOLLOW_PITCH };
            wake();
        },
        rest,
        hint() {
            lean = { yaw: HINT_YAW, pitch: REST_PITCH };
            wake();
            hintTimer = setTimeout(rest, HINT_MS);
        },
        dragBy(radians) {
            clearTimeout(hintTimer);
            drag = radians;
            wake();
        },
        /* `nextTurns` counts half turns: even shows the front, odd shows the back. */
        turnTo(nextTurns) {
            drag = null;
            turns = nextTurns;
            wake();
        },
        destroy() {
            clearTimeout(hintTimer);
            cancelAnimationFrame(frame);
            resize.disconnect();
            canvas.removeEventListener("webglcontextlost", handleLost);
            canvas.remove();
            releaseContext(gl);
        },
    };
}
