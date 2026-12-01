import { mkdirSync, writeFileSync } from 'node:fs';
import { ui } from '../../packages/translations/ui';
import { patientText } from '../../packages/translations/patient';
import { languageName } from '../../packages/translations/language-names';

const directory = 'artifacts/ios-capture-tests';
mkdirSync(directory, { recursive: true });
const cases = (['en', 'da'] as const).map((locale) => {
  const t = ui[locale];
  const autonym = locale === 'en' ? 'English' : 'Dansk';
  const keys = ['continue', 'light', 'done', 'search', 'settings', 'privacyPolicy', 'back', 'yes', 'no', 'log', 'all'] as const;
  const values = { ...Object.fromEntries(keys.map((key) => [key, t[key]])), autonym, languageRow: `${languageName(locale, locale)} — ${autonym}`,
    question: patientText('thorax_001', 1, locale) };
  const dictionary = Object.entries(values).map(([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n');
  return `func test_${locale}() throws { try capture([${dictionary}]) }`;
}).join('\n');
writeFileSync(`${directory}/StoreScreenshots.swift`, `import XCTest

final class StoreScreenshots: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "org.openmedtalk.app")
    override func setUpWithError() throws {
        continueAfterFailure = false
        app.launch()
    }
    override func tearDownWithError() throws {
        let hierarchy = XCTAttachment(string: app.debugDescription)
        hierarchy.name = "Accessibility hierarchy"
        hierarchy.lifetime = .keepAlways
        add(hierarchy)
        snapshot("final-state")
        app.terminate()
    }
    func button(_ label: String) -> XCUIElement {
        let button = app.buttons[label].firstMatch
        if button.exists { return button }
        return app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch
    }
    func tap(_ label: String) {
        let element = button(label)
        XCTAssertTrue(element.waitForExistence(timeout: 30), "Missing button: \\(label)")
        if !element.isHittable {
            for _ in 0..<4 {
                app.swipeDown()
                if element.isHittable { break }
            }
        }
        element.tap()
    }
    func field(_ label: String, text: String) {
        let element = app.textFields[label].firstMatch
        XCTAssertTrue(element.waitForExistence(timeout: 30), "Missing field: \\(label)")
        element.tap()
        var entered = ""
        for character in text {
            element.typeText(String(character))
            entered.append(character)
            let applied = XCTNSPredicateExpectation(predicate: NSPredicate(format: "value == %@", entered), object: element)
            XCTAssertEqual(XCTWaiter.wait(for: [applied], timeout: 5), .completed, "Input did not settle: \\(entered)")
        }
    }
    func snapshot(_ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }
    func capture(_ t: [String: String]) throws {
        tap(t["autonym"]!)
        tap(t["continue"]!)
        tap(t["light"]!)
        tap(t["continue"]!)
        tap(t["done"]!)
        XCTAssertTrue(app.textFields[t["search"]!].firstMatch.waitForExistence(timeout: 30))
        snapshot("01-languages")
        tap(t["settings"]!)
        XCTAssertTrue(button(t["privacyPolicy"]!).waitForExistence(timeout: 30))
        snapshot("02-settings")
        tap(t["privacyPolicy"]!)
        snapshot("03-privacy")
        tap(t["back"]!)
        tap(t["back"]!)
        tap(t["languageRow"]!)
        tap(t["yes"]!)
        tap(t["continue"]!)
        XCTAssertTrue(button(t["search"]!).waitForExistence(timeout: 30))
        snapshot("04-topics")
        tap(t["search"]!)
        field(t["search"]!, text: t["question"]!)
        tap(t["question"]!)
        XCTAssertTrue(app.descendants(matching: .any)["patient-question"].firstMatch.waitForExistence(timeout: 30))
        snapshot("05-question")
        tap(t["no"]!)
        tap(t["log"]!)
        tap(t["all"]!)
        snapshot("06-log")
    }
    ${cases}
}
`);
