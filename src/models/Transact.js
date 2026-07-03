import mongoose from "mongoose";

const transactSchema = new mongoose.Schema(
    {
        tripId: { type: mongoose.Schema.Types.ObjectId, ref: "Trip", required: true },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        amount: { type: Number, required: true, min: 0 },
        description: { type: String, required: false },
        date: { type: Date, default: Date.now },
    },
    { timestamps: true }
);

export const Transact = mongoose.models.Transact || mongoose.model("Transact", transactSchema);