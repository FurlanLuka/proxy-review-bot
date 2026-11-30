import XCTest
@testable import ProxyReviewBotCore

final class ReviewDraftsSettingTests: XCTestCase {
    private func settingsJSON(_ extra: String = "") -> Data {
        Data("""
        {
            "reviewMode": "auto", "postReviews": "ask", "autoApprove": "off", "smallPullRequestLineLimit": 200,
            "maxRounds": 5, "pollIntervalSeconds": 60, "answerQuestions": true, "watch": [], "skip": [],
            "toolPaths": { "claude": null, "gh": null, "git": null }\(extra)
        }
        """.utf8)
    }

    func testOlderServiceWithoutTheFieldDecodesAsOff() throws {
        let settings = try JSONDecoder().decode(BotSettings.self, from: settingsJSON())

        XCTAssertNil(settings.reviewDrafts)
    }

    func testSavedValueRoundTrips() throws {
        let settings = try JSONDecoder().decode(BotSettings.self, from: settingsJSON(#", "reviewDrafts": true"#))
        let object = try XCTUnwrap(
            JSONSerialization.jsonObject(with: JSONEncoder().encode(settings)) as? [String: Any]
        )

        XCTAssertEqual(settings.reviewDrafts, true)
        XCTAssertEqual(object["reviewDrafts"] as? Bool, true)
    }

    func testUnsetValueIsLeftOutSoTheServiceDefaultApplies() throws {
        let settings = try JSONDecoder().decode(BotSettings.self, from: settingsJSON())
        let object = try XCTUnwrap(
            JSONSerialization.jsonObject(with: JSONEncoder().encode(settings)) as? [String: Any]
        )

        XCTAssertNil(object["reviewDrafts"])
    }
}
