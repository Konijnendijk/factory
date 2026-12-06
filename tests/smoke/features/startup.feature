Feature: Locally built app images start

  Scenario: The bridge accepts TCP connections
    Then the bridge accepts a TCP connection before its startup deadline

  Scenario: The worker completes startup
    Then the worker logs startup completion before its startup deadline
