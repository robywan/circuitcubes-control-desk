# CircuitCubes Control Desk

A browser control desk for driving motorised LEGO locomotives powered by Circuit Cubes, using a LEGO Powered Up remote as the physical controller.

## Language

### Hardware

**Locomotive**:
A motorised LEGO train engine powered by a single Battery Cube; a Locomotive with several motors is still one Locomotive.
_Avoid_: Train, loco

**Battery Cube**:
The Circuit Cubes Bluetooth Battery Cube that powers a Locomotive's motors.
_Avoid_: Circuit Cube, hub

**Battery voltage**:
The voltage of a Battery Cube's internal battery, as reported by the Battery Cube itself.
_Avoid_: Battery level, charge, livello batteria

**Channel**:
One of the three motor outputs (A, B, C) of a Battery Cube.
_Avoid_: Port, output

**Remote**:
The LEGO Powered Up Remote (88010) used as the physical controller.
_Avoid_: Controller, pad

**Remote battery**:
The charge of the Remote's batteries as a percentage, as reported by the Remote itself.
_Avoid_: Remote voltage, voltaggio del Remote

### Driving

**Speed step**:
One of the discrete speed levels a Locomotive can be set to: positive is forward, negative is reverse, zero is stopped.
_Avoid_: Gear, notch, throttle, marcia

**Direction**:
Whether a Locomotive moves forward or in reverse.
_Avoid_: Senso di marcia, verso

**Driven Channel**:
A Channel chosen to receive the Power; a Locomotive has at least one, and every driving control acts on all of them at once.
_Avoid_: Active motor, selected motor, enabled Channel

**Inversion**:
The property of a Channel whose motor turns the opposite way for the same Direction, so that motors mounted facing opposite ways push the Locomotive the same way.
_Avoid_: Reverse, inverted Direction

**Power**:
The 0–255 output level a Battery Cube applies to the Driven Channels, the same for all of them.
_Avoid_: Speed, PWM

**Stall power**:
The Power below which a Locomotive's motors do not turn: when starting, the Power jumps from 0 to it, and when stopping, it drops from it to 0. The Power of Speed step ±1 is never below it.
_Avoid_: Threshold, minimum power, Power minima, soglia

**Inertia**:
The gradual change of the Power towards the Power of the current Speed step, the same when speeding up and when slowing down.
_Avoid_: Momentum, ramp, rampa

**Brake**:
The driving control that, while held, lowers the Power towards zero at its own rate, regardless of the Inertia; the Speed step follows the Power down.
_Avoid_: Emergency brake, freno di emergenza
