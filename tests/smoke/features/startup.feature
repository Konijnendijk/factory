Feature: Locally built app images start

  Scenario: The bridge accepts TCP connections on the Compose network
    Then the bridge accepts a TCP connection before its startup deadline

  Scenario: The worker stays running without Temporal
    Then the worker's foreground Python process stays running through the observation window
