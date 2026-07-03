import { Router } from 'express';

import { Trip } from '../models/Trip.js';
import { User } from '../models/User.js';
import { Transact } from '../models/Transact.js';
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

            const populatedTrip = await Trip.findById(trip._id).populate('users', 'username').populate('ownerId', 'username');
            res.status(201).json({ message: 'Trip created successfully', trip: populatedTrip });
        } catch (error) {
            console.error('Error creating trip:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    })
    .get(verifyJWT, async (req, res) => {
        try {
            const trips = await Trip.find({ users: req.user._id }).populate('users', 'username').populate('ownerId', 'username');
            res.status(200).json({ trips });
        } catch (error) {
            console.error('Error fetching trips:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    });

router.route('/:tripId')
    .get(verifyJWT, async (req, res) => {
        try {
            const trip = await Trip.findOne({ _id: req.params.tripId, users: req.user._id })
                .populate('users', 'username')
                .populate('ownerId', 'username');
            if (!trip) {
                return res.status(404).json({ message: 'Trip not found or user is not part of the trip' });
            }
            res.status(200).json({ trip });
        } catch (error) {
            console.error('Error fetching trip:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    })
    .delete(verifyJWT, async (req, res) => {
        try {
            const trip = await Trip.findOne({ _id: req.params.tripId, ownerId: req.user._id });
            if (!trip) {
                return res.status(404).json({ message: 'Trip not found or user is not allowed to delete this trip' });
            }

            // Cascading delete: delete all transactions associated with this trip
            await Transact.deleteMany({ tripId: req.params.tripId });

            // Delete the trip itself
            await Trip.deleteOne({ _id: req.params.tripId });

            res.status(200).json({ message: 'Trip deleted successfully' });
        } catch (error) {
            console.error('Error deleting trip:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    });

router.route('/:tripId')
    .delete(verifyJWT, async (req, res) => {
        try {
            const trip = await Trip.findOne({ _id: req.params.tripId, ownerId: req.user._id });
            if (!trip) {
                return res.status(404).json({ message: 'Trip not found or user is not allowed to delete the trip' });
            }

            await Trip.deleteOne({ _id: req.params.tripId });
            await Transaction.deleteMany({ tripId: req.params.tripId });
            res.status(200).json({ message: 'Trip deleted successfully' });
        } catch (error) {
            console.error('Error deleting trip:', error);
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

            if (!trip.users.some(id => id.toString() === userId.toString())) {
                trip.users.push(userId);
                await trip.save();
            }

            const populatedTrip = await Trip.findById(trip._id).populate('users', 'username').populate('ownerId', 'username');
            res.status(200).json({ message: 'User added to trip successfully', trip: populatedTrip });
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
            if (!trip.users.some(id => id.toString() === userIdToRemove.toString())) {
                return res.status(404).json({ message: 'User not found in the trip' });
            }
            trip.users = trip.users.filter(id => id.toString() !== userIdToRemove.toString());
            await trip.save();

            const populatedTrip = await Trip.findById(trip._id).populate('users', 'username').populate('ownerId', 'username');
            res.status(200).json({ message: 'User removed from trip successfully', trip: populatedTrip });
        } catch (error) {
            console.error('Error removing user from trip:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    });

export default router;