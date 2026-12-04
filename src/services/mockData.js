// Frontend preview data only. Replace this service with a supported integration later.
export const DEMO_GROUPS = [
  { id: 'g-1042', number: 'NG-1042', name: 'Al Noor Family', state: 'Package Assigned' },
  { id: 'g-1043', number: 'NG-1043', name: 'Rahman Group', state: 'Package Assigned' },
  { id: 'g-1044', number: 'NG-1044', name: 'Safar Travelers', state: 'Pending Review' },
  { id: 'g-1045', number: 'NG-1045', name: 'Barakah Umrah', state: 'Package Assigned' },
]

export const TARGET_PAGE = 'https://masar.nusuk.sa/umrah/mutamer-group/group-list'

export function createLog(group, action, status = 'Prepared') {
  const now = new Date()
  return {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    groupNumber: group.number,
    groupName: group.name,
    action,
    status,
    date: now.toLocaleDateString(),
    time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  }
}
