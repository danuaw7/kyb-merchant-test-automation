@api
Feature: The merchant lifecycle

@api_reg_01 @smoke_test
  Scenario: A merchant is registered, rejected, fixed and finally approved
    Given user is logged in as "merchant1"
    And user performs POST request to "/merchants" with body:
      """
      {
        "businessName": "Warung API {unique:5}",
        "nib": "{unique:13}",
        "npwp": "0912345678901234",
        "nik": "3201567812340001",
        "phone": "08{unique:10}",
        "address": "Jl. Sudirman No. 1, Jakarta Pusat",
        "businessType": "FOOD_BEVERAGE"
      }
      """
    And the response should have status "201"
    And the response data at "status" should be "DRAFT"
    And the response data at "owner" should be "merchant1"
    And the response data at "rejectReason" should be null
    And the response data at "documents" should have length 0
    And the response nik should be masked
    And the response should not contain an error field
    And the response data at "id" is saved as "merchantId"
    And the merchant saved as "merchantId" has all three documents
    And user performs POST request to "/merchants/@merchantId/submit" without parameters
    And the response data at "status" should be "SUBMITTED"

    # The reviewer picks it up and turns it down with a reason
    And user is logged in as "reviewer"
    And user performs POST request to "/admin/merchants/@merchantId/review" without parameters
    And the response data at "status" should be "IN_REVIEW"
    And user performs POST request to "/admin/merchants/@merchantId/decision" with body:
      """
      { "decision": "REJECTED", "reason": "Store photo is unreadable" }
      """
    And the response data at "status" should be "REJECTED"
    And the response data at "rejectReason" should be "Store photo is unreadable"

    # The merchant submits again, and the old reason is wiped
    And user is logged in as "merchant1"
    And user performs POST request to "/merchants/@merchantId/submit" without parameters
    And the response data at "status" should be "SUBMITTED"
    And the response data at "rejectReason" should be null

    # The reviewer reviews once more and approves
    And user is logged in as "reviewer"
    And user performs POST request to "/admin/merchants/@merchantId/review" without parameters
    And the response data at "status" should be "IN_REVIEW"
    When user performs POST request to "/admin/merchants/@merchantId/decision" with body:
      """
      { "decision": "APPROVED" }
      """
    Then the response should have status "200"
    And the response data at "status" should be "APPROVED"
    And the response should not contain an error field

  @api_reg_02 @smoke_test
  Scenario Outline: Registration rejects an invalid <field>
    Given user is logged in as "merchant1"
    When user performs POST request to "/merchants" with a valid body except:
      | <field>      | <value>      |
    Then the response should have status "400"
    And the response code should be "VALIDATION_ERROR"
    And the response message should be "Invalid input"
    And the field error on "<field>" should be "<error>"

    Examples:
      | field        | value          | error                                                 |
      | businessName | ab             | Must be 3-100 characters                              |
      | nib          | 123456789012   | Must be exactly 13 digits                             |
      | nib          | 12345678901234 | Must be exactly 13 digits                             |
      | nib          | 123456789012a  | Must be exactly 13 digits                             |
      | phone        | 08123456       | Must start with 08 or +628 followed by 7-11 digits    |
      | phone        | 6281234567890  | Must start with 08 or +628 followed by 7-11 digits    |
      | address      | Jl. Sudi       | Must be 10-200 characters                             |
      | businessType | MANUFACTURING  | Must be one of FOOD_BEVERAGE, RETAIL, SERVICES, OTHER |
      | businessName | {repeat:x:101} | Must be 3-100 characters                              |
      | address      | {repeat:x:201} | Must be 10-200 characters                             |
      | npwp         | 12345678901234 | Must be 15 or 16 digits                               |
      | nik          | 320156781234000110 | Must be exactly 16 digits                         |

  @api_reg_03 @smoke_test
  Scenario Outline: Registration rejects a missing <field>
    Given user is logged in as "merchant1"
    When user performs POST request to "/merchants" without "<field>"
    Then the response should have status "400"
    And the response code should be "VALIDATION_ERROR"
    And the response message should be "Invalid input"

    Examples:
      | field        |
      | businessName |
      | nib          |
      | npwp         |
      | nik          |
      | phone        |
      | address      |
      | businessType |

  @api_reg_04
  Scenario Outline: Registration accepts <field> written as <case>
    Given user is logged in as "merchant1"
    When user performs POST request to "/merchants" with a valid body except:
      | <field> | <value> |
    Then the response should have status "201"
    And the response data at "status" should be "DRAFT"
    And the response nik should be masked
    And the response should not contain an error field

    Examples:
      | field | case                 | value            |
      | npwp  | 15 digits            | 123456789012345  |
      | npwp  | 16 digits            | 1234567890123456 |
      | nik   | 16 digits            | 3201567812340001 |
      | phone | international format | +628{unique:10}  |

  @api_reg_05
  Scenario: Submitting with only the ktp is refused
    Given user is logged in as "merchant1"
    And user performs POST request to "/merchants" with body:
      """
      {
        "businessName": "Warung API {unique:5}",
        "nib": "{unique:13}",
        "npwp": "0912345678901234",
        "nik": "3201567812340001",
        "phone": "08{unique:10}",
        "address": "Jl. Sudirman No. 1, Jakarta Pusat",
        "businessType": "FOOD_BEVERAGE"
      }
      """
    And the response should have status "201"
    And the response data at "id" is saved as "merchantId"
    When user uploads the documents "KTP" to the merchant saved as "merchantId"
    And user performs POST request to "/merchants/@merchantId/submit" without parameters
    Then the response should have status "409"
    And the response code should be "MISSING_DOCUMENTS"
    And the response message should be "Missing documents: NPWP, STORE_PHOTO"

  @api_reg_06 @smoke_test
  Scenario Outline: Starting a review is refused when <case>
    Given "merchant1" has a merchant in status "<status>" saved as "merchantId"
    And user is logged in as "<caller>"
    When user performs POST request to "/admin/merchants/@merchantId/review" without parameters
    Then the response should have status "<code>"
    And the response code should be "<error>"
    And the response message should be "<message>"

    Examples:
      | case                     | status    | caller    | code | error          | message                                  |
      | the merchant is a draft  | DRAFT     | reviewer  | 409  | INVALID_STATUS | Cannot start review when status is DRAFT |
      | the caller is a merchant | SUBMITTED | merchant1 | 403  | FORBIDDEN      | Requires role reviewer                   |

  @api_reg_07
  Scenario Outline: The decision is refused when <case>
    Given "merchant1" has a merchant in status "IN_REVIEW" saved as "merchantId"
    And user is logged in as "reviewer"
    When user performs POST request to "/admin/merchants/@merchantId/decision" with body:
      """
      { "decision": "<decision>", "reason": "<reason>" }
      """
    Then the response should have status "400"
    And the response code should be "VALIDATION_ERROR"
    And the response message should be "Invalid input"

    Examples:
      | case                     | decision | reason         |
      | the reason is missing    | REJECTED |                |
      | the reason is too long   | REJECTED | {repeat:x:501} |
      | the decision is unknown  | MAYBE    | Anything       |

  @api_reg_08
  Scenario: A merchant cannot submit a merchant owned by someone else
    Given user is logged in as "merchant1"
    And user performs POST request to "/merchants" with body:
      """
      {
        "businessName": "Warung API {unique:5}",
        "nib": "{unique:13}",
        "npwp": "0912345678901234",
        "nik": "3201567812340001",
        "phone": "08{unique:10}",
        "address": "Jl. Sudirman No. 1, Jakarta Pusat",
        "businessType": "FOOD_BEVERAGE"
      }
      """
    And the response should have status "201"
    And the response data at "id" is saved as "merchantId"
    And the merchant saved as "merchantId" has all three documents
    And user is logged in as "merchant2"
    When user performs POST request to "/merchants/@merchantId/submit" without parameters
    Then the response should have status "403"
    And the response code should be "FORBIDDEN"
    And the response message should be "Not your merchant"

  @api_reg_09 @smoke_test
  Scenario Outline: Every nik is masked when <reader> reads <what>
    Given user is logged in as "merchant1"
    And user performs POST request to "/merchants" with body:
      """
      {
        "businessName": "Warung API {unique:5}",
        "nib": "{unique:13}",
        "npwp": "0912345678901234",
        "nik": "3201567812340001",
        "phone": "08{unique:10}",
        "address": "Jl. Sudirman No. 1, Jakarta Pusat",
        "businessType": "FOOD_BEVERAGE"
      }
      """
    And the response should have status "201"
    And the response data at "id" is saved as "merchantId"
    And user is logged in as "<reader>"
    When user performs GET request to "<endpoint>" without parameters
    Then the response should have status "200"
    And no nik in the response is unmasked
    And the merchant saved as "merchantId" has a masked nik 

    Examples:
      | reader    | what              | endpoint               |
      | merchant1 | their own merchant| /merchants/@merchantId |
      | reviewer  | any merchant      | /merchants/@merchantId |
      | merchant1 | their own list    | /merchants             |

  @api_reg_10
  Scenario: The reviewer list can be filtered by status
    Given "merchant1" has a merchant in status "SUBMITTED" saved as "merchantId"
    And user is logged in as "reviewer"
    When user performs GET request to "/admin/merchants" with parameters:
      | Param Name | Param Value |
      | status     | SUBMITTED   |
    Then the response should have status "200"
    And the response list should only contain status "SUBMITTED"

  @api_reg_11
  Scenario Outline: Uploads are refused once the merchant is <status>
    Given "merchant1" has a merchant in status "<status>" saved as "merchantId"
    When user uploads a valid "KTP" document to the merchant saved as "merchantId"
    Then the response should have status "409"
    And the response code should be "INVALID_STATUS"
    And the response message should be "Cannot upload documents when status is <status>"

    Examples:
      | status    |
      | SUBMITTED |
      | APPROVED  |

  @api_reg_12 @known_bug @bug_06
  Scenario Outline: A nib already taken is refused when <second> registers it
    Given user is logged in as "merchant1"
    And user performs POST request to "/merchants" with body:
      """
      {
        "businessName": "Warung API {unique:5}",
        "nib": "{unique:13}",
        "npwp": "0912345678901234",
        "nik": "3201567812340001",
        "phone": "081{unique:9}",
        "address": "Jl. Sudirman No. 1, Jakarta Pusat",
        "businessType": "FOOD_BEVERAGE"
      }
      """
    And the response should have status "201"
    And user is logged in as "<second>"
    When user performs POST request to "/merchants" with body:
      """
      {
        "businessName": "Warung Lain {unique:5}",
        "nib": "{unique:13}",
        "npwp": "0912345678901234",
        "nik": "3201567812340001",
        "phone": "082{unique:9}",
        "address": "Jl. Sudirman No. 1, Jakarta Pusat",
        "businessType": "FOOD_BEVERAGE"
      }
      """
    Then the response should have status "409"
    And the response code should be "DUPLICATE_NIB"
    And the response should not contain an error field

    Examples:
      | second    |
      | merchant1 |
      | merchant2 |

  @api_reg_13 @known_bug @bug_07
  Scenario: A phone already taken is refused when written in the other format
    Given user is logged in as "merchant1"
    And user performs POST request to "/merchants" with body:
      """
      {
        "businessName": "Warung API {unique:5}",
        "nib": "1{unique:12}",
        "npwp": "0912345678901234",
        "nik": "3201567812340001",
        "phone": "08{unique:10}",
        "address": "Jl. Sudirman No. 1, Jakarta Pusat",
        "businessType": "FOOD_BEVERAGE"
      }
      """
    And the response should have status "201"
    When user performs POST request to "/merchants" with body:
      """
      {
        "businessName": "Warung Lain {unique:5}",
        "nib": "2{unique:12}",
        "npwp": "0912345678901234",
        "nik": "3201567812340001",
        "phone": "+628{unique:10}",
        "address": "Jl. Sudirman No. 1, Jakarta Pusat",
        "businessType": "FOOD_BEVERAGE"
      }
      """
    Then the response should have status "409"
    And the response code should be "DUPLICATE_PHONE"

  @api_reg_14 @known_bug @bug_04
  Scenario Outline: A <decision> decision before the review is refused
    Given "merchant1" has a merchant in status "SUBMITTED" saved as "merchantId"
    And user is logged in as "reviewer"
    When user performs POST request to "/admin/merchants/@merchantId/decision" with body:
      """
      { "decision": "<decision>", "reason": "Skipped the review" }
      """
    Then the response should have status "409"
    And the response code should be "INVALID_STATUS"

    Examples:
      | decision |
      | APPROVED |
      | REJECTED |

  @api_reg_15 @known_bug @bug_05
  Scenario: An approved merchant cannot be submitted again
    Given "merchant1" has a merchant in status "APPROVED" saved as "merchantId"
    When user performs POST request to "/merchants/@merchantId/submit" without parameters
    Then the response should have status "409"
    And the response code should be "INVALID_STATUS"

  @api_reg_16 @known_bug @bug_13
  Scenario: The decision endpoint checks the role before it checks the status
    Given user is logged in as "merchant1"
    And user performs POST request to "/merchants" with body:
      """
      {
        "businessName": "Warung API {unique:5}",
        "nib": "{unique:13}",
        "npwp": "0912345678901234",
        "nik": "3201567812340001",
        "phone": "08{unique:10}",
        "address": "Jl. Sudirman No. 1, Jakarta Pusat",
        "businessType": "FOOD_BEVERAGE"
      }
      """
    And the response should have status "201"
    And the response data at "id" is saved as "merchantId"
    When user performs POST request to "/admin/merchants/@merchantId/decision" with body:
      """
      { "decision": "APPROVED" }
      """
    Then the response should have status "403"
    And the response code should be "FORBIDDEN"

  @api_reg_17 @known_bug @bug_10
  Scenario: A file just over 2 MB is rejected
    Given user is logged in as "merchant1"
    And user performs POST request to "/merchants" with body:
      """
      {
        "businessName": "Warung API {unique:5}",
        "nib": "{unique:13}",
        "npwp": "0912345678901234",
        "nik": "3201567812340001",
        "phone": "08{unique:10}",
        "address": "Jl. Sudirman No. 1, Jakarta Pusat",
        "businessType": "FOOD_BEVERAGE"
      }
      """
    And the response should have status "201"
    And the response data at "id" is saved as "merchantId"
    When user uploads an image just over the limit as "KTP" to the merchant saved as "merchantId"
    Then the response should have status "413"
    And the response code should be "FILE_TOO_LARGE"

  # BUG: these lengths are accepted instead of refused
  @api_reg_18 @known_bug @bug_12 @bug_11
  Scenario Outline: Registration rejects an invalid <field> of <value>
    Given user is logged in as "merchant1"
    When user performs POST request to "/merchants" with a valid body except:
      | <field>      | <value>      |
    Then the response should have status "400"
    And the response code should be "VALIDATION_ERROR"
    And the response message should be "Invalid input"
    And the field error on "<field>" should be "<error>"

    Examples:
      | field | value                | error                     |
      | npwp  | 12345678901234567    | Must be 15 or 16 digits   |
      | npwp  | 12345678901234567890 | Must be 15 or 16 digits   |
      | nik   | 320156781234000      | Must be exactly 16 digits |

  # BUG: two of the three types are enough for the submit to succeed
  @api_reg_19 @known_bug @bug_03
  Scenario: Submitting with only two of the three documents is refused
    Given user is logged in as "merchant1"
    And user performs POST request to "/merchants" with body:
      """
      {
        "businessName": "Warung API {unique:5}",
        "nib": "{unique:13}",
        "npwp": "0912345678901234",
        "nik": "3201567812340001",
        "phone": "08{unique:10}",
        "address": "Jl. Sudirman No. 1, Jakarta Pusat",
        "businessType": "FOOD_BEVERAGE"
      }
      """
    And the response should have status "201"
    And the response data at "id" is saved as "merchantId"
    When user uploads the documents "KTP, STORE_PHOTO" to the merchant saved as "merchantId"
    And user performs POST request to "/merchants/@merchantId/submit" without parameters
    Then the response should have status "409"
    And the response code should be "MISSING_DOCUMENTS"
    And the response message should be "Missing documents: NPWP"

  # BUG: a reason of nothing but spaces is accepted
  @api_reg_20 @known_bug @bug_09
  Scenario: A rejection with a reason of nothing but spaces is refused
    Given "merchant1" has a merchant in status "IN_REVIEW" saved as "merchantId"
    And user is logged in as "reviewer"
    When user performs POST request to "/admin/merchants/@merchantId/decision" with body:
      """
      { "decision": "REJECTED", "reason": "{repeat: :3}" }
      """
    Then the response should have status "400"
    And the response code should be "VALIDATION_ERROR"
    And the response message should be "Invalid input"

  # BUG: reading someone else's merchant is answered 200 with their data
  @api_reg_21 @known_bug @bug_01
  Scenario: A merchant cannot read a merchant owned by someone else
    Given user is logged in as "merchant1"
    And user performs POST request to "/merchants" with body:
      """
      {
        "businessName": "Warung API {unique:5}",
        "nib": "{unique:13}",
        "npwp": "0912345678901234",
        "nik": "3201567812340001",
        "phone": "08{unique:10}",
        "address": "Jl. Sudirman No. 1, Jakarta Pusat",
        "businessType": "FOOD_BEVERAGE"
      }
      """
    And the response should have status "201"
    And the response data at "id" is saved as "merchantId"
    And user is logged in as "merchant2"
    When user performs GET request to "/merchants/@merchantId" without parameters
    Then the response should have status "403"
    And the response code should be "FORBIDDEN"
    And the response message should be "Not your merchant"

  # BUG-02: the reviewer list answers with every nik in full, while the single
  # record reads mask it correctly.
  @api_reg_22 @known_bug @bug_02
  Scenario: The reviewer list masks every nik
    Given "merchant1" has a merchant in status "SUBMITTED" saved as "merchantId"
    And user is logged in as "reviewer"
    When user performs GET request to "/admin/merchants" without parameters
    Then the response should have status "200"
    And no nik in the response is unmasked
