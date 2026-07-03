import './env.js';

import { connectDB } from './db/connect.js';
import app from './app.js';

import chalk from 'chalk';

connectDB().then(() => {
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
        console.log(chalk.green(`- Server running on port ${PORT}`));
    });
}).catch((error) => {
    console.error(chalk.red('- Error starting the server:'), error);
});