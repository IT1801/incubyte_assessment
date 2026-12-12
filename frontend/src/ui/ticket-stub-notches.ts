const PERFORATION_X = 'calc(100% - 11rem)';
const NOTCH = `circle 10px at ${PERFORATION_X}`;

export const TICKET_STUB_NOTCH_MASK = `radial-gradient(${NOTCH} 0, transparent 98%, #000) top / 100% 51% no-repeat, radial-gradient(${NOTCH} 100%, transparent 98%, #000) bottom / 100% 51% no-repeat`;
