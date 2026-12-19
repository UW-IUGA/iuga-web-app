export const CREATIVE_COMMITTEE = "Creative";

const creativeRecruitmentDefaults = {
    formUrl: "https://docs.google.com/forms/d/e/1FAIpQLScLSHKvodPVaOamDhxKH1GG7kiX2CXIhUFjlspSBp5NFw-5JA/viewform",
    closesAt: new Date("2026-10-18T23:59:00-07:00"),
};

/*
 * @behavior Make sure the Creative committee exists with a recruitment campaign. Leaves a campaign
 *           that is already there alone, so later database edits persist across restarts.
 */
export async function seedCreativeRecruitment(Committee) {
    await Committee.updateOne(
        { name: CREATIVE_COMMITTEE },
        { $setOnInsert: { name: CREATIVE_COMMITTEE, desc: "", isActive: true, recruitment: creativeRecruitmentDefaults } },
        { upsert: true }
    );
    await Committee.updateOne(
        { name: CREATIVE_COMMITTEE, recruitment: { $exists: false } },
        { $set: { recruitment: creativeRecruitmentDefaults } }
    );
}
