import mongoose from 'mongoose'

const activityLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['group-prepared', 'settings-updated'], required: true },
  groupKey: { type: String, maxlength: 200, default: null },
  groupNumber: { type: String, maxlength: 80, default: null },
  groupName: { type: String, maxlength: 160, default: null },
  action: { type: String, required: true, maxlength: 200 },
  status: { type: String, required: true, maxlength: 80 },
  occurredAt: { type: Date, default: Date.now, required: true },
}, { timestamps: true, versionKey: false })

activityLogSchema.index({ userId: 1, occurredAt: -1 })

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema)
