import './env.js';

import express from 'express';
import cookieParser from 'cookie-parser';

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(process.cwd() + '/public'));

import authRoutes from './routes/auth.js';
import transactRoutes from './routes/transact.js';
import tripRoutes from './routes/trip.js';

app.use('/api/auth', authRoutes);
app.use('/api/transacts', transactRoutes);
app.use('/api/trips', tripRoutes);

export default app;