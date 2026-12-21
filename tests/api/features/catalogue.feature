@api
Feature: Product catalogue
  Scenario: List the names of all Polo products
    When I retrieve the product catalogue
    Then I see the names of products by the selected brand
