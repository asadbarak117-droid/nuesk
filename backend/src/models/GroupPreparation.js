import mongoose from 'mongoose'

const preparedGroupSchema = new mongoose.Schema({
  groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null },
  groupKey: { type: String, required: true, maxlength: 200 },
  number: { type: String, required: true, maxlength: 80 },
  name: { type: String, required: true, maxlength: 160 },
}, { _id: false })

const groupPreparationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  sourceTabId: { type: String, required: true, maxlength: 32 },
  groups: { type: [preparedGroupSchema], required: true, minlength: 1, maxlength: 100 },
  targetTime: { type: Date, default: null },
  activityLogIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ActivityLog' }],
}, { timestamps: true, versionKey: false })

groupPreparationSchema.index({ userId: 1, createdAt: -1 })

export const GroupPreparation = mongoose.model('GroupPreparation', groupPreparationSchema)
