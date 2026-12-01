// Starting data used to fill a brand-new database (and by the login page before sign-in).
// Shared by the browser app and the server API.

export const DEFAULT_INSTITUTE = {
  name: 'Ganpati Computer Education Center',
  shortName: 'Ganpati Computer',
  code: 'GAN026',
  address: 'Old Cinema Street, Gopal Ji Mohalla, Near Ajmeri Gate, Beawar, Rajasthan 305901',
  phone: '7014939998',
  email: 'gcecbeawar@gmail.com',
  website: 'ganpaticomputer.co.in',
  receiptPrefix: 'GCE/26-27/',
};

export const DEFAULT_COURSES = [
  { id: 'rscit', name: 'RSCIT', fullName: 'Rajasthan State Certificate Course in Information Technology', category: 'Certificate' },
  { id: 'tally-prime', name: 'Tally Prime', fullName: 'Tally Prime – Accounting & GST', category: 'Accounting' },
  { id: 'advance-basic', name: 'Advance Basic', fullName: 'Advance Basic Computer Course', category: 'Computer Basics' },
  { id: 'advance-excel', name: 'Advance Excel', fullName: 'Advanced Microsoft Excel', category: 'Office' },
  { id: 'hindi-typing', name: 'Hindi Typing', fullName: 'Hindi Typing', category: 'Typing' },
  { id: 'english-typing', name: 'English Typing', fullName: 'English Typing', category: 'Typing' },
  { id: 'dtp', name: 'DTP', fullName: 'Desktop Publishing', category: 'Design' },
  { id: 'programming', name: 'Programming', fullName: 'Programming Course', category: 'Programming' },
  { id: 'ai-course', name: 'AI Course', fullName: 'Artificial Intelligence Course', category: 'AI' },
].map((c) => ({ ...c, fee: 0, durationMonths: 0, active: true }));
