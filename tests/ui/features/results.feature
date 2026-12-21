@ui
Feature: London search results
  Background:
    Given I am on the Booking home page
    When I select the trip currency

  @e2e
  Scenario: View availability for the third property
    When I select the destination city from the suggestions
    And I select a flexible stay in the current month
    And I configure the travel party
    And I search for stays
    Then the results include the target position and retain the destination and currency
    When I open availability for the target property
    Then the selected property opens in a new tab and the results remain in the original tab
