import mongoose from 'mongoose'

const groupSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sourceTabId: { type: String, required: true, maxlength: 32 },
  externalKey: { type: String, required: true, trim: true, maxlength: 200 },
  number: { type: String, required: true, trim: true, maxlength: 80 },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  state: { type: String, required: true, trim: true, maxlength: 100 },
  eligible: { type: Boolean, required: true },
  selectionState: { type: String, enum: ['selected', 'not-selected', 'unknown'], required: true },
  lastSnapshotId: { type: mongoose.Schema.Types.ObjectId, ref: 'GroupSnapshot', required: true },
  lastSeenAt: { type: Date, required: true },
}, { timestamps: true, versionKey: false })

groupSchema.index({ userId: 1, sourceTabId: 1, externalKey: 1 }, { unique: true })
groupSchema.index({ userId: 1, sourceTabId: 1, lastSeenAt: -1 })

export const Group = mongoose.model('Group', groupSchema)
