from __future__ import annotations
from typing import List
from app.models.machine import Machine, MachineType, Transition, StateMetadata


def get_example_library() -> List[Machine]:
    examples: List[Machine] = []

    # 1. Simple Mealy machine with two states (Parity Checker / Inverter)
    # q0 on 0 -> q0/0, on 1 -> q1/1; q1 on 0 -> q1/0, on 1 -> q0/1
    examples.append(Machine(
        id="ex_mealy_two_state",
        name="1. Two-State Mealy Parity Detector",
        description="A classic 2-state Mealy machine detecting odd parity of 1s in a binary stream.",
        type=MachineType.MEALY,
        states=["q0", "q1"],
        input_alphabet=["0", "1"],
        output_alphabet=["0", "1"],
        initial_state="q0",
        transitions=[
            Transition(from_state="q0", to_state="q0", input_symbol="0", output_symbol="0"),
            Transition(from_state="q0", to_state="q1", input_symbol="1", output_symbol="1"),
            Transition(from_state="q1", to_state="q1", input_symbol="0", output_symbol="1"),
            Transition(from_state="q1", to_state="q0", input_symbol="1", output_symbol="0"),
        ],
        state_metadata={
            "q0": StateMetadata(id="q0", label="q0 (Even)", is_initial=True, x=150, y=200),
            "q1": StateMetadata(id="q1", label="q1 (Odd)", is_initial=False, x=450, y=200),
        }
    ))

    # 2. Mealy machine requiring state splitting
    # Here state q1 has incoming transitions with output 0 AND output 1.
    # q0 -> q1 with output 0, q1 -> q1 with output 1. State q1 MUST be split in Moore!
    examples.append(Machine(
        id="ex_mealy_state_splitting",
        name="2. Mealy Machine Requiring State Splitting",
        description="State q1 receives incoming transitions with outputs '0' and '1', necessitating splitting into q1_0 and q1_1 in the Moore machine.",
        type=MachineType.MEALY,
        states=["q0", "q1", "q2"],
        input_alphabet=["0", "1"],
        output_alphabet=["0", "1"],
        initial_state="q0",
        transitions=[
            Transition(from_state="q0", to_state="q1", input_symbol="0", output_symbol="0"),
            Transition(from_state="q0", to_state="q2", input_symbol="1", output_symbol="1"),
            Transition(from_state="q1", to_state="q1", input_symbol="0", output_symbol="1"),  # Self-loop produces 1
            Transition(from_state="q1", to_state="q2", input_symbol="1", output_symbol="0"),
            Transition(from_state="q2", to_state="q0", input_symbol="0", output_symbol="0"),
            Transition(from_state="q2", to_state="q1", input_symbol="1", output_symbol="1"),  # Incoming to q1 with 1
        ],
        state_metadata={
            "q0": StateMetadata(id="q0", label="q0", is_initial=True, x=150, y=150),
            "q1": StateMetadata(id="q1", label="q1 (Splits)", is_initial=False, x=400, y=150),
            "q2": StateMetadata(id="q2", label="q2", is_initial=False, x=275, y=320),
        }
    ))

    # 3. Mealy machine with multiple incoming outputs (2's Complement Generator)
    # Generates 2's complement of a binary number scanned LSB to MSB.
    # Copies bits until the first 1 is encountered, then inverts all subsequent bits.
    examples.append(Machine(
        id="ex_mealy_twos_complement",
        name="3. 2's Complement Generator (Multiple Outputs)",
        description="Processes binary numbers from LSB to MSB. Replicates bits until first 1 is seen, then inverts all remaining bits.",
        type=MachineType.MEALY,
        states=["qA", "qB"],
        input_alphabet=["0", "1"],
        output_alphabet=["0", "1"],
        initial_state="qA",
        transitions=[
            Transition(from_state="qA", to_state="qA", input_symbol="0", output_symbol="0"),
            Transition(from_state="qA", to_state="qB", input_symbol="1", output_symbol="1"),
            Transition(from_state="qB", to_state="qB", input_symbol="0", output_symbol="1"),
            Transition(from_state="qB", to_state="qB", input_symbol="1", output_symbol="0"),
        ],
        state_metadata={
            "qA": StateMetadata(id="qA", label="qA (Scan)", is_initial=True, x=180, y=220),
            "qB": StateMetadata(id="qB", label="qB (Invert)", is_initial=False, x=450, y=220),
        }
    ))

    # 4. Mealy machine containing self-loops with different outputs
    # Sequence detector for '101'
    examples.append(Machine(
        id="ex_mealy_sequence_detector",
        name="4. '101' Sequence Detector (Self-Loops)",
        description="Mealy machine detecting occurrences of the pattern '101' in a binary stream with self-loops on non-matching symbols.",
        type=MachineType.MEALY,
        states=["s0", "s1", "s2"],
        input_alphabet=["0", "1"],
        output_alphabet=["0", "1"],
        initial_state="s0",
        transitions=[
            Transition(from_state="s0", to_state="s0", input_symbol="0", output_symbol="0"),
            Transition(from_state="s0", to_state="s1", input_symbol="1", output_symbol="0"),
            Transition(from_state="s1", to_state="s2", input_symbol="0", output_symbol="0"),
            Transition(from_state="s1", to_state="s1", input_symbol="1", output_symbol="0"),
            Transition(from_state="s2", to_state="s0", input_symbol="0", output_symbol="0"),
            Transition(from_state="s2", to_state="s1", input_symbol="1", output_symbol="1"),  # Detected '101'
        ],
        state_metadata={
            "s0": StateMetadata(id="s0", label="s0 (Reset)", is_initial=True, x=140, y=200),
            "s1": StateMetadata(id="s1", label="s1 (Got 1)", is_initial=False, x=340, y=140),
            "s2": StateMetadata(id="s2", label="s2 (Got 10)", is_initial=False, x=540, y=200),
        }
    ))

    # 5. Moore machine with binary outputs (Modulo 3 Counter)
    # Computes value of binary number mod 3. Output is 1 if divisible by 3, 0 otherwise.
    examples.append(Machine(
        id="ex_moore_binary_mod3",
        name="5. Moore Binary Modulo 3 Recognizer",
        description="Moore machine computing value modulo 3. State S0 has output '1' (divisible by 3), S1 and S2 have output '0'.",
        type=MachineType.MOORE,
        states=["S0", "S1", "S2"],
        input_alphabet=["0", "1"],
        output_alphabet=["0", "1"],
        initial_state="S0",
        state_outputs={"S0": "1", "S1": "0", "S2": "0"},
        transitions=[
            Transition(from_state="S0", to_state="S0", input_symbol="0"),
            Transition(from_state="S0", to_state="S1", input_symbol="1"),
            Transition(from_state="S1", to_state="S2", input_symbol="0"),
            Transition(from_state="S1", to_state="S0", input_symbol="1"),
            Transition(from_state="S2", to_state="S1", input_symbol="0"),
            Transition(from_state="S2", to_state="S2", input_symbol="1"),
        ],
        state_metadata={
            "S0": StateMetadata(id="S0", label="S0/1", output="1", is_initial=True, x=160, y=180),
            "S1": StateMetadata(id="S1", label="S1/0", output="0", is_initial=False, x=420, y=140),
            "S2": StateMetadata(id="S2", label="S2/0", output="0", is_initial=False, x=300, y=340),
        }
    ))

    # 6. Moore machine with multiple (3+) output symbols (Traffic Controller / Signal State)
    # Output alphabet: ["RED", "YELLOW", "GREEN"]
    examples.append(Machine(
        id="ex_moore_traffic_signal",
        name="6. Multi-Output Moore Traffic Controller",
        description="Demonstrates Moore machine with non-binary output alphabet: R (Red), Y (Yellow), G (Green).",
        type=MachineType.MOORE,
        states=["A", "B", "C"],
        input_alphabet=["tick", "timer"],
        output_alphabet=["R", "Y", "G"],
        initial_state="A",
        state_outputs={"A": "R", "B": "G", "C": "Y"},
        transitions=[
            Transition(from_state="A", to_state="A", input_symbol="tick"),
            Transition(from_state="A", to_state="B", input_symbol="timer"),
            Transition(from_state="B", to_state="B", input_symbol="tick"),
            Transition(from_state="B", to_state="C", input_symbol="timer"),
            Transition(from_state="C", to_state="C", input_symbol="tick"),
            Transition(from_state="C", to_state="A", input_symbol="timer"),
        ],
        state_metadata={
            "A": StateMetadata(id="A", label="A/Red", output="R", is_initial=True, x=160, y=160),
            "B": StateMetadata(id="B", label="B/Green", output="G", is_initial=False, x=440, y=160),
            "C": StateMetadata(id="C", label="C/Yellow", output="Y", is_initial=False, x=300, y=320),
        }
    ))

    # 7. Machine containing unreachable states (Dead State Analysis)
    examples.append(Machine(
        id="ex_mealy_unreachable",
        name="7. Mealy Machine with Unreachable States",
        description="State 'u1' and 'u2' have transitions between each other but cannot be reached from initial state 'q0'.",
        type=MachineType.MEALY,
        states=["q0", "q1", "u1", "u2"],
        input_alphabet=["0", "1"],
        output_alphabet=["0", "1"],
        initial_state="q0",
        transitions=[
            Transition(from_state="q0", to_state="q1", input_symbol="0", output_symbol="1"),
            Transition(from_state="q0", to_state="q0", input_symbol="1", output_symbol="0"),
            Transition(from_state="q1", to_state="q0", input_symbol="0", output_symbol="0"),
            Transition(from_state="q1", to_state="q1", input_symbol="1", output_symbol="1"),
            # Isolated island
            Transition(from_state="u1", to_state="u2", input_symbol="0", output_symbol="0"),
            Transition(from_state="u1", to_state="u1", input_symbol="1", output_symbol="1"),
            Transition(from_state="u2", to_state="u1", input_symbol="0", output_symbol="1"),
            Transition(from_state="u2", to_state="u2", input_symbol="1", output_symbol="0"),
        ],
        state_metadata={
            "q0": StateMetadata(id="q0", label="q0", is_initial=True, x=150, y=150),
            "q1": StateMetadata(id="q1", label="q1", is_initial=False, x=350, y=150),
            "u1": StateMetadata(id="u1", label="u1 (Dead)", is_initial=False, x=150, y=330),
            "u2": StateMetadata(id="u2", label="u2 (Dead)", is_initial=False, x=350, y=330),
        }
    ))

    # 8. Machine containing an initial state with NO incoming transitions
    # Once initial state 'start' is exited, it is never re-entered.
    examples.append(Machine(
        id="ex_mealy_source_initial",
        name="8. Initial State with No Incoming Transitions",
        description="The initial state 'start' has zero incoming transitions. Demonstrates clean initial-output convention handling in Moore conversion.",
        type=MachineType.MEALY,
        states=["start", "loopA", "loopB"],
        input_alphabet=["0", "1"],
        output_alphabet=["0", "1"],
        initial_state="start",
        transitions=[
            Transition(from_state="start", to_state="loopA", input_symbol="0", output_symbol="1"),
            Transition(from_state="start", to_state="loopB", input_symbol="1", output_symbol="0"),
            Transition(from_state="loopA", to_state="loopB", input_symbol="0", output_symbol="0"),
            Transition(from_state="loopA", to_state="loopA", input_symbol="1", output_symbol="1"),
            Transition(from_state="loopB", to_state="loopA", input_symbol="0", output_symbol="1"),
            Transition(from_state="loopB", to_state="loopB", input_symbol="1", output_symbol="0"),
        ],
        state_metadata={
            "start": StateMetadata(id="start", label="start (Source)", is_initial=True, x=140, y=220),
            "loopA": StateMetadata(id="loopA", label="loopA", is_initial=False, x=380, y=150),
            "loopB": StateMetadata(id="loopB", label="loopB", is_initial=False, x=380, y=300),
        }
    ))

    return examples
