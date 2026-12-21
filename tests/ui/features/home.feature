@ui
Feature: Booking home page
  Background:
    Given I am on the Booking home page

  Scenario: Display prices in Turkish lira
    When I select the trip currency
    Then the header shows the selected currency

  Scenario: Configure a group travelling with pets
    When I configure the travel party
    Then the guest selector retains the adults and pets settings
