const { Interpreter } = require("./interpreter");

const code = `
a^17 b^5

df f dt b
df q
da db t
db b dt r
dt t f
db
`;

const program = Interpreter.parse(code);
Interpreter.run(program);
