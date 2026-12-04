@web
Feature: Login

  @web_auth_01 @smoke_test
  Scenario Outline: Log in on the <page> page is refused with <case>
    Given user opens the "<page>" page
    When user fills the login form with "<username>" and a "<password>" password
    And user clicks the "Log in" button
    Then system will displayed "Wrong username or password"
    And the login form should be displayed

    Examples:
      | page     | case               | username   | password |
      | merchant | a wrong password   | merchant1  | wrong    |
      | reviewer | a wrong password   | reviewer1  | wrong    |
      | merchant | an unknown account | nosuchuser | valid    |
      | reviewer | an unknown account | nosuchuser | valid    |

  @web_auth_02 @smoke_test
  Scenario Outline: Logging out of the <page> page returns to the login form
    Given user opens the "<page>" page
    And user fills the login form with "<username>" and a "valid" password
    And user clicks the "Log in" button
    And the "<page>" page should be displayed for "<username>"
    When user clicks the "Log out" button
    Then the login form should be displayed

    Examples:
      | page     | username  |
      | merchant | merchant1 |
      | reviewer | reviewer1 |
