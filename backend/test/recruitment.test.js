import assert from "node:assert/strict";
import { test } from "node:test";
import recruitmentRouter from "../routes/api/v1/controllers/recruitment.js";
import { makeTestApi, roleAssignmentsGranting } from "./testApi.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const OFFICER_ID = "64b0000000000000000000aa";
const officer = { isAuthenticated: true, userId: OFFICER_ID };
const FORM_URL = "https://docs.google.com/forms/d/e/example/viewform";

const openCampaign = (committee = "Tech") => ({
    committee,
    formUrl: FORM_URL,
    closesAt: new Date(Date.now() + 7 * DAY_MS),
});
const closedCampaign = (committee = "Creative") => ({
    committee,
    formUrl: FORM_URL,
    closesAt: new Date(Date.now() - DAY_MS),
});

// An in-memory CommitteeRecruitment model with the query shapes the controller uses. Its rows are
// what the tests assert on, so a request that changes nothing is visible.
function fakeCampaignStore(campaigns = [], { error } = {}) {
    const rows = campaigns.map((campaign) => ({ ...campaign }));
    const byCommittee = (a, b) => (a.committee < b.committee ? -1 : a.committee > b.committee ? 1 : 0);
    const models = {
        CommitteeRecruitment: {
            findOne(filter) {
                if (error) throw error;
                const row = rows.find(
                    (campaign) =>
                        campaign.committee === filter.committee && campaign.closesAt > filter.closesAt.$gt,
                );
                return { lean: () => ({ exec: async () => (row ? { ...row } : null) }) };
            },
            find() {
                return {
                    sort(spec) {
                        return {
                            lean: () => ({
                                exec: async () => {
                                    const sorted = spec.committee === 1 ? [...rows].sort(byCommittee) : [...rows];
                                    return sorted.map((campaign) => ({ ...campaign }));
                                },
                            }),
                        };
                    },
                };
            },
            findOneAndUpdate(filter, update, options) {
                return {
                    lean: () => ({
                        exec: async () => {
                            let row = rows.find((campaign) => campaign.committee === filter.committee);
                            if (!row && options.upsert) {
                                row = { committee: filter.committee };
                                rows.push(row);
                            }
                            Object.assign(row, update.$set);
                            return { ...row };
                        },
                    }),
                };
            },
            deleteOne(filter) {
                return {
                    exec: async () => {
                        const index = rows.findIndex((campaign) => campaign.committee === filter.committee);
                        if (index === -1) return { deletedCount: 0 };
                        rows.splice(index, 1);
                        return { deletedCount: 1 };
                    },
                };
            },
        },
    };
    return { rows, models };
}

// Runs `fn` against a recruitment API. `permissions` are the session user's role grants; `session`
// defaults to a signed-in officer.
async function withApi({ campaigns, error, permissions = ["recruitment.manage"], session = officer }, fn) {
    const store = fakeCampaignStore(campaigns, { error });
    const api = await makeTestApi({
        router: recruitmentRouter,
        mountPath: "/api/v1/recruitment",
        models: { ...store.models, RoleAssignments: roleAssignmentsGranting(permissions) },
        session,
    });
    try {
        return await fn({ api, store });
    } finally {
        await api.close();
    }
}

test("GET /:committee returns the form and deadline for any committee whose campaign is open", async () => {
    const campaign = openCampaign("Tech");

    await withApi({ campaigns: [campaign] }, async ({ api }) => {
        const response = await api.request("GET", "/api/v1/recruitment/Tech");

        assert.equal(response.status, 200);
        assert.equal(response.headers["cache-control"], "no-store");
        assert.deepEqual(response.body, {
            status: "success",
            application: {
                isOpen: true,
                formUrl: FORM_URL,
                closesAt: campaign.closesAt.toISOString(),
            },
        });
    });
});

test("GET /:committee reports closed when the deadline has passed or no campaign exists", async (t) => {
    await t.test("deadline has passed", async () => {
        await withApi({ campaigns: [closedCampaign("Tech")] }, async ({ api }) => {
            const response = await api.request("GET", "/api/v1/recruitment/Tech");

            assert.equal(response.status, 200);
            assert.deepEqual(response.body, { status: "success", application: { isOpen: false } });
        });
    });

    await t.test("no campaign for the committee", async () => {
        await withApi({ campaigns: [openCampaign("Tech")] }, async ({ api }) => {
            const response = await api.request("GET", "/api/v1/recruitment/Design");

            assert.equal(response.status, 200);
            assert.deepEqual(response.body, { status: "success", application: { isOpen: false } });
        });
    });
});

test("GET /:committee matches the committee name exactly", async () => {
    await withApi({ campaigns: [openCampaign("Creative")] }, async ({ api }) => {
        const response = await api.request("GET", "/api/v1/recruitment/creative");

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { status: "success", application: { isOpen: false } });
    });
});

test("GET /:committee returns an error response when the database lookup fails", async (t) => {
    t.mock.method(console, "error", () => {});
    await withApi({ error: new Error("database unavailable") }, async ({ api }) => {
        const response = await api.request("GET", "/api/v1/recruitment/Tech");

        assert.equal(response.status, 500);
        assert.equal(response.body.status, "error");
    });
});

test("admin campaign routes refuse a signed-out visitor with 401 and change nothing", async () => {
    await withApi({ campaigns: [openCampaign("Tech")], session: {} }, async ({ api, store }) => {
        const list = await api.request("GET", "/api/v1/recruitment/admin/campaigns");
        const upsert = await api.request("PUT", "/api/v1/recruitment/admin/campaigns/Design", {
            formUrl: FORM_URL,
            closesAt: "2030-01-01T00:00:00Z",
        });
        const remove = await api.request("DELETE", "/api/v1/recruitment/admin/campaigns/Tech");

        assert.deepEqual([list.status, upsert.status, remove.status], [401, 401, 401]);
        assert.equal(store.rows.length, 1);
    });
});

test("admin campaign routes refuse a signed-in user without recruitment.manage with 403 and change nothing", async () => {
    await withApi({ campaigns: [openCampaign("Tech")], permissions: ["feedback.manage"] }, async ({ api, store }) => {
        const list = await api.request("GET", "/api/v1/recruitment/admin/campaigns");
        const upsert = await api.request("PUT", "/api/v1/recruitment/admin/campaigns/Design", {
            formUrl: FORM_URL,
            closesAt: "2030-01-01T00:00:00Z",
        });
        const remove = await api.request("DELETE", "/api/v1/recruitment/admin/campaigns/Tech");

        assert.deepEqual([list.status, upsert.status, remove.status], [403, 403, 403]);
        assert.deepEqual(list.body, { status: "error", message: "Not authorized" });
        assert.equal(store.rows.length, 1);
        assert.equal(store.rows[0].committee, "Tech");
    });
});

test("GET /admin/campaigns lists every campaign, open and closed, sorted by committee", async () => {
    const tech = openCampaign("Tech");
    const creative = closedCampaign("Creative");
    await withApi({ campaigns: [tech, creative] }, async ({ api }) => {
        const response = await api.request("GET", "/api/v1/recruitment/admin/campaigns");

        assert.equal(response.status, 200);
        assert.equal(response.headers["cache-control"], "no-store");
        assert.deepEqual(response.body, {
            status: "success",
            campaigns: [
                { committee: "Creative", formUrl: FORM_URL, closesAt: creative.closesAt.toISOString(), isOpen: false },
                { committee: "Tech", formUrl: FORM_URL, closesAt: tech.closesAt.toISOString(), isOpen: true },
            ],
        });
    });
});

test("PUT /admin/campaigns/:committee creates a campaign, trimming the committee name", async () => {
    await withApi({ campaigns: [] }, async ({ api, store }) => {
        const closesAt = "2030-10-18T23:59:00-07:00";
        const response = await api.request(
            "PUT",
            "/api/v1/recruitment/admin/campaigns/%20%20Design%20",
            { formUrl: `  ${FORM_URL}  `, closesAt },
        );

        assert.equal(response.status, 200);
        assert.equal(response.headers["cache-control"], "no-store");
        assert.deepEqual(response.body, {
            status: "success",
            campaign: {
                committee: "Design",
                formUrl: FORM_URL,
                closesAt: new Date(closesAt).toISOString(),
                isOpen: true,
            },
        });
        assert.deepEqual(store.rows, [
            { committee: "Design", formUrl: FORM_URL, closesAt: new Date(closesAt) },
        ]);
    });
});

test("PUT /admin/campaigns/:committee replaces the form and deadline of an existing campaign", async () => {
    const newUrl = "https://forms.example.org/apply";
    await withApi({ campaigns: [closedCampaign("Creative")] }, async ({ api, store }) => {
        const closesAt = "2030-02-01T12:00:00Z";
        const response = await api.request("PUT", "/api/v1/recruitment/admin/campaigns/Creative", {
            formUrl: newUrl,
            closesAt,
        });

        assert.equal(response.status, 200);
        assert.equal(response.body.campaign.formUrl, newUrl);
        assert.equal(response.body.campaign.isOpen, true);
        assert.equal(store.rows.length, 1);
        assert.equal(store.rows[0].formUrl, newUrl);
        assert.deepEqual(store.rows[0].closesAt, new Date(closesAt));
    });
});

test("PUT /admin/campaigns/:committee rejects a form link that is not a valid https URL", async (t) => {
    const badUrls = {
        "plain http": "http://forms.example.org/apply",
        "javascript scheme": "javascript:alert(1)",
        "not a URL": "not a link",
        "only the scheme": "https://",
        "longer than 500 characters": `https://forms.example.org/${"a".repeat(500)}`,
        "missing": undefined,
    };

    for (const [label, formUrl] of Object.entries(badUrls)) {
        await t.test(label, async () => {
            await withApi({ campaigns: [] }, async ({ api, store }) => {
                const response = await api.request("PUT", "/api/v1/recruitment/admin/campaigns/Design", {
                    formUrl,
                    closesAt: "2030-01-01T00:00:00Z",
                });

                assert.equal(response.status, 400);
                assert.equal(response.body.status, "error");
                assert.match(response.body.message, /https:\/\//);
                assert.equal(store.rows.length, 0);
            });
        });
    }
});

test("PUT /admin/campaigns/:committee rejects a closing time that is not an ISO date", async (t) => {
    for (const closesAt of ["next Tuesday", "October 18 2026", "2026-13-45T00:00:00Z", 1786000000000, undefined]) {
        await t.test(String(closesAt), async () => {
            await withApi({ campaigns: [] }, async ({ api, store }) => {
                const response = await api.request("PUT", "/api/v1/recruitment/admin/campaigns/Design", {
                    formUrl: FORM_URL,
                    closesAt,
                });

                assert.equal(response.status, 400);
                assert.match(response.body.message, /ISO date/);
                assert.equal(store.rows.length, 0);
            });
        });
    }
});

test("PUT and DELETE reject a committee name that is blank or longer than 80 characters", async () => {
    await withApi({ campaigns: [] }, async ({ api, store }) => {
        const blank = await api.request("PUT", "/api/v1/recruitment/admin/campaigns/%20%20%20", {
            formUrl: FORM_URL,
            closesAt: "2030-01-01T00:00:00Z",
        });
        const tooLong = await api.request("PUT", `/api/v1/recruitment/admin/campaigns/${"x".repeat(81)}`, {
            formUrl: FORM_URL,
            closesAt: "2030-01-01T00:00:00Z",
        });
        const blankDelete = await api.request("DELETE", "/api/v1/recruitment/admin/campaigns/%20");

        assert.equal(blank.status, 400);
        assert.match(blank.body.message, /1 to 80 characters/);
        assert.equal(tooLong.status, 400);
        assert.match(tooLong.body.message, /1 to 80 characters/);
        assert.equal(blankDelete.status, 400);
        assert.equal(store.rows.length, 0);
    });
});

test("DELETE /admin/campaigns/:committee removes the campaign", async () => {
    await withApi({ campaigns: [openCampaign("Tech"), openCampaign("Design")] }, async ({ api, store }) => {
        const response = await api.request("DELETE", "/api/v1/recruitment/admin/campaigns/Tech");

        assert.equal(response.status, 200);
        assert.equal(response.headers["cache-control"], "no-store");
        assert.deepEqual(response.body, { status: "success" });
        assert.deepEqual(store.rows.map((campaign) => campaign.committee), ["Design"]);
    });
});

test("DELETE /admin/campaigns/:committee returns 404 when no campaign exists for the committee", async () => {
    await withApi({ campaigns: [openCampaign("Tech")] }, async ({ api, store }) => {
        const response = await api.request("DELETE", "/api/v1/recruitment/admin/campaigns/Design");

        assert.equal(response.status, 404);
        assert.equal(response.body.status, "error");
        assert.equal(store.rows.length, 1);
    });
});
