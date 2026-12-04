@api
Feature: Login

  @api_auth_01 @smoke_test
  Scenario Outline: Login fails with <case>
    When user performs POST request to "/auth/login" as "<username>" with a "<password>" password
    Then the response should have status "401"
    And the response code should be "INVALID_CREDENTIALS"
    And the response message should be "Wrong username or password"

    Examples:
      | case             | username   | password |
      | a wrong password | merchant1  | wrong    |
      | an unknown user  | nosuchuser | valid    |

  @api_auth_02
  Scenario Outline: <method> <endpoint> is refused for the wrong role
    Given user is logged in as "<role>"
    When user performs <method> request to "<endpoint>" without parameters
    Then the response should have status "403"
    And the response code should be "FORBIDDEN"
    And the response message should be "Requires role <required>"

    Examples:
      | role      | method | endpoint                  | required |
      | merchant1 | GET    | /admin/merchants          | reviewer |
      | merchant1 | POST   | /admin/merchants/1/review | reviewer |
      | reviewer  | POST   | /merchants                | merchant |
      | reviewer  | GET    | /merchants                | merchant |
      | reviewer  | POST   | /merchants/1/submit       | merchant |
      | reviewer  | POST   | /merchants/1/documents    | merchant |

  @api_auth_03
  Scenario Outline: <method> <endpoint> answers not found for an id that does not exist
    Given user is logged in as "<account>"
    When user performs <method> request to "<endpoint>" without parameters
    Then the response should have status "404"
    And the response code should be "NOT_FOUND"
    And the response message should be "Merchant not found"

    Examples:
      | account   | method | endpoint                         |
      | merchant1 | GET    | /merchants/999999                |
      | merchant1 | POST   | /merchants/999999/submit         |
      | merchant1 | POST   | /merchants/999999/documents      |
      | reviewer  | POST   | /admin/merchants/999999/review   |
      | reviewer  | POST   | /admin/merchants/999999/decision |

  # BUG: the decision endpoint validates the body before it checks the
  # role, so a merchant is answered 400 VALIDATION_ERROR instead of 403.
  @api_auth_04 @known_bug @bug_13
  Scenario: POST /admin/merchants/1/decision is refused for the wrong role
    Given user is logged in as "merchant1"
    When user performs POST request to "/admin/merchants/1/decision" without parameters
    Then the response should have status "403"
    And the response code should be "FORBIDDEN"
    And the response message should be "Requires role reviewer"
