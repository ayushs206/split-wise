import mongoose from 'mongoose';

const tripSchema = new mongoose.Schema(
    {
        ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        name: { type: String, required: true },
        description: { type: String, default: '' },
        users: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    },
    { timestamps: true }
);

export const Trip = mongoose.models.Trip || mongoose.model('Trip', tripSchema);