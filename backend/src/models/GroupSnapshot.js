import mongoose from 'mongoose'

const snapshotGroupSchema = new mongoose.Schema({
  externalKey: { type: String, required: true, maxlength: 200 },
  number: { type: String, required: true, maxlength: 80 },
  name: { type: String, required: true, maxlength: 160 },
  state: { type: String, required: true, maxlength: 100 },
  eligible: { type: Boolean, required: true },
  selectionState: { type: String, enum: ['selected', 'not-selected', 'unknown'], required: true },
}, { _id: false })

const groupSnapshotSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  sourceTabId: { type: String, required: true, maxlength: 32 },
  tableStatus: { type: String, enum: ['ready', 'empty', 'multiple-matching-tables', 'unrecognized-table', 'table-not-found'], required: true },
  groups: { type: [snapshotGroupSchema], default: [], maxlength: 500 },
  totalEligible: { type: Number, required: true, min: 0 },
  selectedCount: { type: Number, required: true, min: 0 },
  unknownSelectionCount: { type: Number, required: true, min: 0 },
  snapshotHash: { type: String, required: true, maxlength: 64 },
}, { timestamps: true, versionKey: false })

groupSnapshotSchema.index({ userId: 1, sourceTabId: 1, createdAt: -1 })
groupSnapshotSchema.index({ userId: 1, sourceTabId: 1, snapshotHash: 1 })

export const GroupSnapshot = mongoose.model('GroupSnapshot', groupSnapshotSchema)
