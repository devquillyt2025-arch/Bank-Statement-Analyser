const fs = require('fs');
let code = fs.readFileSync('c:/Projects/Spend Anlyser/app.js', 'utf8');

// Fix escaped backticks
code = code.replace(/\\\`₹\\\$\\{/g, '\`₹${');
code = code.replace(/\\\}\\\`/g, '}\`');
code = code.replace(/\\\`\\\$\\{/g, '\`${');
code = code.replace(/return \\\`/g, 'return \`');
code = code.replace(/      \\\`/g, '      \`');
code = code.replace(/\\\$\\{/g, '${');

// In case the above didn't catch everything (like the \` itself without the dollar sign)
code = code.replace(/\\\`/g, '\`');
// Wait, the regex `\\\`` looks for a backslash followed by a backtick.

fs.writeFileSync('c:/Projects/Spend Anlyser/app.js', code);
console.log('Fixed app.js syntax');
