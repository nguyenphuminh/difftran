class Interpreter {
    // Variable name can be whatever, just not empty, not a plain number, and not starting with "d"
    static isValidVarName(name) {
        return (
            name !== "" &&
            !/^-?\d+$/.test(name) &&
            !name.startsWith("d")
        );
    }

    // Parse an exponent string, only non-negative integers allowed
    static parseExponent(str, errorCode) {
        if (!/^\d+$/.test(str)) {
            throw new Error(errorCode);
        }

        return BigInt(str);
    }

    // Parse into state and ops with params
    static parse(code) {
        const lines = code
            .split(/\r?\n/) // Split into lines
            .map(line => line.trim()) // Trim whitespace of each line
            .filter(line => line.length !== 0) // Gather commands (non-empty lines)
            // Convert each command into ops
            .map(line => line.split(/\s+/));

        if (lines.length === 0) {
            throw new Error("EMPTY_PROGRAM");
        }

        // Get state
        const stateTokens = lines[0];

        const state = {
            coeff: 1n,
            vars: new Map()
        };

        for (const token of stateTokens) {
            // Plain integers multiply into the coefficient
            if (/^-?\d+$/.test(token)) {
                state.coeff *= BigInt(token);
                continue;
            }

            const args = token.split("^");
            const varName = args[0];

            if (!Interpreter.isValidVarName(varName)) {
                throw new Error("INVALID_STATE_VARIABLE_NAME");
            }

            let power = 1n;

            if (args.length === 2) {
                power = Interpreter.parseExponent(args[1], "INVALID_STATE_EXPONENT");
            } else if (args.length !== 1) {
                throw new Error("INVALID_STATE");
            }

            state.vars.set(varName, (state.vars.get(varName) ?? 0n) + power);
        }

        // Get commands
        const commands = [];

        for (let index = 1; index < lines.length; index++) {
            const command = [];
            const ops = lines[index];

            for (const op of ops) {
                const args = op.split("^");
                const opName = args[0];

                let multiplier = 1n;

                if (args.length === 2) {
                    multiplier = Interpreter.parseExponent(args[1], "INVALID_OP_EXPONENT");
                } else if (args.length !== 1) {
                    throw new Error("INVALID_OP");
                }

                // "d" + variable name is a derivative
                if (opName.startsWith("d")) {
                    const varName = opName.slice(1);

                    if (!Interpreter.isValidVarName(varName)) {
                        throw new Error("INVALID_OP_VARIABLE_NAME");
                    }

                    command.push({ type: "diff", varName, times: multiplier });
                } else {
                    if (!Interpreter.isValidVarName(opName)) {
                        throw new Error("INVALID_OP_VARIABLE_NAME");
                    }

                    command.push({ type: "mul", varName: opName, times: multiplier });
                }
            }

            commands.push(command);
        }

        return { state, commands };
    }

    // Run a command on a state, returns the new state or null if it is zero
    static runCommand(state, command) {
        if (state.coeff === 0n) {
            return null;
        }

        let coeff = state.coeff;
        const vars = new Map(state.vars);

        for (const { type, varName, times } of command) {
            const power = vars.get(varName) ?? 0n;

            if (type === "mul") {
                vars.set(varName, power + times);
            } else {
                // Differentiating more times than the power gives zero
                if (power < times) {
                    return null;
                }

                // d/dx^n of x^p = p(p-1)...(p-n+1) x^(p-n)
                for (let k = 0n; k < times; k++) {
                    coeff *= power - k;
                }

                vars.set(varName, power - times);
            }
        }

        return { coeff, vars };
    }

    // Run a parsed program
    static run(program, log = true, steps = Infinity) {
        const { commands } = program;
        let state = program.state;

        if (log) {
            console.log(Interpreter.stateToString(state));
        }

        for (let step = 0; step < steps; step++) {
            let nextState = null;

            for (let index = 0; index < commands.length; index++) {
                nextState = Interpreter.runCommand(state, commands[index]);

                if (nextState !== null) {
                    break;
                }
            }

            // No command gave a non-zero state, halt
            if (nextState === null) {
                break;
            }

            state = nextState;

            if (log) {
                console.log(Interpreter.stateToString(state));
            }
        }

        return state;
    }

    // Parse a state object to string
    static stateToString(state) {
        const fields = [];

        for (const [key, power] of state.vars) {
            if (power === 0n) continue;

            fields.push(power === 1n ? key : `${key}^${power}`);
        }

        return [state.coeff.toString(), ...fields].join(" ");
    }
}

module.exports = { Interpreter };
