import mongoose from 'mongoose'

const settingsSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  enabled: { type: Boolean, default: true },
  targetTime: { type: Date, default: null },
  captchaSolved: { type: Number, default: 0, min: 0, max: 100000 },
}, { timestamps: true, versionKey: false })

export const Settings = mongoose.model('Settings', settingsSchema)
