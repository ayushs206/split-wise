import { Router } from 'express';

import { Trip } from '../models/Trip.js';
import { verifyJWT } from '../middlewares/jwt.js';

const router = Router();

router.route('/')
    .post(verifyJWT, async (req, res) => {
        try {
            if (!req.body) {
                return res.status(400).json({ message: 'Request body is missing' });
            }

            const { name, description } = req.body;
            if (!name) {
                return res.status(400).json({ message: 'Name is required' });
            }

            const trip = await Trip.create({
                ownerId: req.user._id,
                name,
                description: description?.trim() || '',
                users: [req.user._id]
            });

            res.status(201).json({ message: 'Trip created successfully', trip });
        } catch (error) {
            console.error('Error creating trip:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    });

router.route('/:tripId')
    .get(verifyJWT, async (req, res) => {
        try {
            const trip = await Trip.findOne({ _id: req.params.tripId, users: req.user._id });
            if (!trip) {
                return res.status(404).json({ message: 'Trip not found or user is not part of the trip' });
            }
            res.status(200).json({ trip });
        } catch (error) {
            console.error('Error fetching trip:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    });

router.route('/:tripId/users')
    .post(verifyJWT, async (req, res) => {
        try {
            const { username } = req.body;
            if (!username) {
                return res.status(400).json({ message: 'Username is required' });
            }

            const user = await User.findOne({ username });
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }
            const userId = user._id;

            const trip = await Trip.findOne({ _id: req.params.tripId, ownerId: req.user._id });
            if (!trip) {
                return res.status(404).json({ message: 'Trip not found or user is not allowed to modify the trip' });
            }

            if (!trip.users.includes(userId)) {
                trip.users.push(userId);
                await trip.save();
            }

            res.status(200).json({ message: 'User added to trip successfully', trip });
        } catch (error) {
            console.error('Error adding user to trip:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    });

router.route('/:tripId/users/:userId')
    .delete(verifyJWT, async (req, res) => {
        try {
            const trip = await Trip.findOne({ _id: req.params.tripId, ownerId: req.user._id });
            if (!trip) {
                return res.status(404).json({ message: 'Trip not found or user is not allowed to modify the trip' });
            }
            const userIdToRemove = req.params.userId;
            if (!trip.users.includes(userIdToRemove)) {
                return res.status(404).json({ message: 'User not found in the trip' });
            }
            trip.users = trip.users.filter(id => id !== userIdToRemove);
            await trip.save();

            res.status(200).json({ message: 'User removed from trip successfully', trip });
        } catch (error) {
            console.error('Error removing user from trip:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    });

export default router;