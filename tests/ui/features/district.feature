@ui @district
Feature: Central London district page
  Scenario: Check availability for the third featured hotel
    Given I am viewing featured hotels in the selected district
    When I check availability for the target featured hotel
    Then the availability request identifies that hotel
