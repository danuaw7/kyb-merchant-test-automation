@web
Feature: Merchant registration and the review that follows

  Background: The merchant is signed in
    Given user opens the "merchant" page
    And user fills the login form with "merchant1" and a "valid" password
    And user clicks the "Log in" button
    And the "merchant" page should be displayed for "merchant1"

  @web_reg_01 @smoke_test
  Scenario: A merchant is registered, submitted and approved by the reviewer
    And user fills the merchant registration form:
      | Business name | Warung QA {unique:13}             |
      | NIB           | {unique:13}                       |
      | NPWP          | 0912345678901234                  |
      | Owner NIK     | 3201567812340001                  |
      | Phone         | 08{unique:9}                      |
      | Address       | Jl. Sudirman No. 1, Jakarta Pusat |
    And user selects the business type "Food & beverage"
    And user clicks the "Register" button
    And system will displayed "registered"  
    And the registered merchant should have status "DRAFT"
    And the registered merchant should show a masked NIK
    And the registered merchant should show no rejection reason
    And user uploads KTP, NPWP and store photo for the registered merchant
    And user clicks the "Submit for review" button for the registered merchant
    And the registered merchant should have status "SUBMITTED"

    # The reviewer signs in and finds it waiting
    And user opens the "reviewer" page
    And user fills the login form with "reviewer1" and a "valid" password
    And user clicks the "Log in" button
    And the "reviewer" page should be displayed for "reviewer1"
    And the registered merchant should have status "SUBMITTED"
    And the registered merchant should be owned by "merchant1"
    And user clicks the "Start review" button for the registered merchant
    And the registered merchant should have status "IN_REVIEW"

    # The reviewer approves, and the list reflects it
    When user clicks the "Approve" button for the registered merchant with reason ""
    Then the registered merchant should have status "APPROVED"

  @web_reg_02 @smoke_test
  Scenario: A rejected merchant can be submitted again, and the reason is cleared
    And a merchant has been submitted for review

    # The reviewer turns it down with a reason
    And user opens the "reviewer" page
    And user fills the login form with "reviewer1" and a "valid" password
    And user clicks the "Log in" button
    And user clicks the "Start review" button for the registered merchant
    And user clicks the "Reject" button for the registered merchant with reason "Blurred KTP photo, please re-upload"

    # The merchant comes back and sees why it was turned down
    And user opens the "merchant" page
    And the registered merchant should have status "REJECTED"
    And the registered merchant should show the rejection reason "Blurred KTP photo, please re-upload"

    # The blurred KTP is replaced, and submitting again wipes the old reason
    And user uploads the "KTP" document for the registered merchant
    When user clicks the "Submit for review" button for the registered merchant
    Then the registered merchant should have status "SUBMITTED"
    And the registered merchant should show no rejection reason

  @web_reg_06 @smoke_test
  Scenario: An approved merchant can no longer be submitted or given a new document
    # The draft is registered, documented and approved
    And a merchant has been submitted for review
    And user opens the "reviewer" page
    And user fills the login form with "reviewer1" and a "valid" password
    And user clicks the "Log in" button
    And user clicks the "Start review" button for the registered merchant
    And user clicks the "Approve" button for the registered merchant with reason ""
    And user opens the "merchant" page
    And the registered merchant should have status "APPROVED"
    And the registered merchant should offer no "Submit for review" button

    # The decision is final, so the server refuses a new document
    When user uploads the "KTP" document for the registered merchant
    Then system will displayed "Cannot upload documents when status is APPROVED"
    And the registered merchant should have status "APPROVED"

  @web_reg_05
  Scenario: Submitting for review is refused while a document is missing
    And a merchant has been registered
    And user uploads the "KTP" document for the registered merchant
    When user clicks the "Submit for review" button for the registered merchant
    Then the registered merchant should have status "DRAFT"

  @web_reg_03
  Scenario Outline: Registration is refused when <field> is <case>
    And user fills the merchant registration form:
      | Business name | Warung QA {unique:13}             |
      | NIB           | {unique:13}                       |
      | NPWP          | 0912345678901234                  |
      | Owner NIK     | 3201567812340001                  |
      | Phone         | 08{unique:9}                      |
      | Address       | Jl. Sudirman No. 1, Jakarta Pusat |
    And user selects the business type "Food & beverage"
    And user fills the merchant "<field>" with "<value>"
    When user clicks the "Register" button
    Then system will displayed "Invalid input"
    And the merchant "<field>" should show the error "<error>"

    Examples:
      | field         | case         | value          | error                     |
      | Business name | empty        |                | Must be 3-100 characters  |
      | NIB           | empty        |                | Must be exactly 13 digits |
      | NPWP          | empty        |                | Must be 15 or 16 digits   |
      | Owner NIK     | empty        |                | Must be exactly 16 digits |
      | Address       | empty        |                | Must be 10-200 characters |
      | Business name | 2 characters | QA             | Must be 3-100 characters  |
      | NIB           | 12 digits    | 123456789012   | Must be exactly 13 digits |
      | NIB           | 14 digits    | 12345678901234 | Must be exactly 13 digits |
      | NPWP          | 14 digits    | 12345678901234 | Must be 15 or 16 digits   |
      | Address       | 9 characters | Jl. Sudir      | Must be 10-200 characters |

    # BUG-11 and BUG-12: these lengths are accepted and the merchant is registered
    @known_bug @bug_12 @bug_11
    Examples:
      | field     | case      | value             | error                     |
      | NPWP      | 17 digits | 12345678901234567 | Must be 15 or 16 digits   |
      | Owner NIK | 15 digits | 320156781234000   | Must be exactly 16 digits |

  @web_reg_04
  Scenario Outline: Registration is refused when the <field> is already registered
    # The first merchant takes the value
    And user fills the merchant registration form:
      | Business name | Warung QA {unique:13}             |
      | NIB           | 1{unique:12}                      |
      | NPWP          | 0912345678901234                  |
      | Owner NIK     | 3201567812340001                  |
      | Phone         | 081{unique:9}                     |
      | Address       | Jl. Sudirman No. 1, Jakarta Pusat |
    And user selects the business type "Food & beverage"
    And user clicks the "Register" button
    And system will displayed "registered"

    # The second merchant differs in everything but the field under test
    When user fills the merchant registration form:
      | Business name | Warung Lain {unique:13}           |
      | NIB           | <nib>                             |
      | NPWP          | 0912345678901234                  |
      | Owner NIK     | 3201567812340001                  |
      | Phone         | <phone>                           |
      | Address       | Jl. Sudirman No. 1, Jakarta Pusat |
    And user selects the business type "Food & beverage"
    And user clicks the "Register" button
    Then system will displayed "<error>"

    Examples:
      | field | nib          | phone         | error                          |
      | phone | 2{unique:12} | 081{unique:9} | Phone number already registered |

    # BUG-06: the duplicate is refused server side, but answered with 200 and a
    # legacy error body, so the page announces: Merchant "undefined" registered
    @known_bug @bug_06
    Examples:
      | field | nib          | phone         | error                  |
      | NIB   | 1{unique:12} | 082{unique:9} | NIB already registered |

  @web_reg_07 @known_bug @bug_08
  Scenario: A merchant registers with an international phone number
    # +628... is a valid number per the requirements doc (section 2), so this should succeed.
    # The form refuses it, so a red run here means the app is wrong, not the test.
    And user fills the merchant "Business name" with "Warung QA {unique:13}"
    And user fills the merchant "NIB" with "{unique:13}"
    And user fills the merchant "NPWP" with "0912345678901234"
    And user fills the merchant "Owner NIK" with "3201567812340001"
    And user fills the merchant "Phone" with "+628{unique:9}"
    And user fills the merchant "Address" with "Jl. Sudirman No. 1, Jakarta Pusat"
    And user selects the business type "Food & beverage"

    # The requirements says this is a valid number, so registration should go through
    When user clicks the "Register" button
    Then system will displayed "registered"

  # BUG-02: the reviewer page prints whatever the list endpoint returns, and that
  # endpoint does not mask the nik.
  @web_reg_08 @known_bug @bug_02
  Scenario: The reviewer page shows a masked NIK
    And a merchant has been submitted for review
    And user opens the "reviewer" page
    And user fills the login form with "reviewer1" and a "valid" password
    And user clicks the "Log in" button
    When the "reviewer" page should be displayed for "reviewer1"
    Then the registered merchant should show a masked NIK
