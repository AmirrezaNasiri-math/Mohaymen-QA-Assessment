@api
Feature: Product search
  Scenario: Find every T-shirt with its full product details
    Given I retrieve the product catalogue
    When I search for products using the selected term
    Then the search returns all and only products in the expected category
