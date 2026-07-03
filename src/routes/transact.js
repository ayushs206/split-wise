import { Router } from 'express';

import { Transact } from '../models/Transact.js';
import { Trip } from '../models/Trip.js';
import { verifyJWT } from '../middlewares/jwt.js';

const router = Router();

function parseTransactionDate(value) {
    if (!value) {
        return new Date();
    }

    const parsedDate = new Date(value);
    if (Number.isNaN(parsedDate.getTime())) {
        return null;
    }

    return parsedDate;
}

router.route('/')
    .post(verifyJWT, async (req, res) => {
        try {
            if (!req.body) {
                return res.status(400).json({ message: 'Request body is missing' });
            }

            const { amount, description, date, tripId } = req.body;
            if (!amount || !description || !date || !tripId) {
                return res.status(400).json({ message: 'All fields are required' });
            }

            if (typeof amount !== 'number' || amount <= 0) {
                return res.status(400).json({ message: 'Amount must be a non-negative number' });
            }

            const parsedDate = parseTransactionDate(date);
            if (!parsedDate) {
                return res.status(400).json({ message: 'Invalid date format' });
            }

            const trip = await Trip.findOne({ _id: tripId, users: req.user._id });
            if (!trip) {
                return res.status(404).json({ message: 'Trip not found or user is not part of the trip' });
            }

            const transaction = await Transact.create({
                tripId: req.body.tripId,
                userId: req.user._id,
                amount,
                description: description?.trim() || '',
                date: parsedDate,
            });

            const populatedTransaction = await Transact.findById(transaction._id).populate('userId', 'username');
            res.status(201).json({ message: 'Transaction created successfully', transaction: populatedTransaction });
        } catch (error) {
            console.error('Error creating transaction:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    });

router.route('/:tripId')
    .get(verifyJWT, async (req, res) => {
        try {
            const { tripId } = req.params;
            const trip = await Trip.findOne({ _id: tripId, users: req.user._id });
            if (!trip) {
                return res.status(404).json({ message: 'Trip not found or user is not part of the trip' });
            }

            const transactions = await Transact.find({ tripId }).populate('userId', 'username').sort({ date: -1 });

            res.status(200).json({ transactions });
        } catch (error) {
            console.error('Error fetching transactions:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    });

router.route('/:transactionId')
    .delete(verifyJWT, async (req, res) => {
        try {
            const { transactionId } = req.params;
            const transaction = await Transact.findOne({ _id: transactionId, userId: req.user._id });
            if (!transaction) {
                return res.status(404).json({ message: 'Transaction not found or user is not allowed to delete this transaction' });
            }

            await Transact.deleteOne({ _id: transactionId, userId: req.user._id });
            res.status(200).json({ message: 'Transaction deleted successfully' });
        } catch (error) {
            console.error('Error deleting transaction:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    });


export default router;