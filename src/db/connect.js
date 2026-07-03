import '../env.js';

import mongoose from 'mongoose';
import chalk from 'chalk';

export const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log(chalk.green('- MongoDB connected'));
    } catch (error) {
        console.error(chalk.red('- Error connecting to MongoDB:'), error);
    }
};