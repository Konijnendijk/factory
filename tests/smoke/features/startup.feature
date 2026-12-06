Feature: Locally built app images start

  Scenario: The bridge accepts TCP connections on the Compose network
    Then the bridge accepts a TCP connection before its startup deadline

  Scenario: The worker completes startup without Temporal
    Then the worker completes startup and is running in the foreground
