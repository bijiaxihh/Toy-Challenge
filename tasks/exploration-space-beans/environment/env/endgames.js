// Reachable bottom-ring endgames. Each row is a shortest 10-move path
// in the bottom two-ring subproblem (including either monochrome color order).
// This is not a lower bound for the full eight-ring toy.
export const BOTTOM_PATHS = [
 ["T", "L1", "R2", "T", "L4", "R5", "T", "R-4", "T", "L3"],
 ["T", "L1", "R2", "T", "L4", "R5", "T", "R-4", "T", "L1"],
 ["T", "L1", "R2", "T", "L-1", "T", "L-4", "T", "L-2", "R4"],
 ["T", "L2", "R2", "T", "L-1", "R-1", "T", "L5", "T", "R5"],
 ["T", "L1", "R2", "T", "L4", "R5", "T", "R-4", "T", "L-2"],
 ["T", "L1", "R2", "T", "L-1", "T", "L-4", "T", "L3", "R4"],
 ["T", "L1", "R2", "T", "L4", "R5", "T", "R-4", "T", "L2"],
 ["T", "L1", "R2", "T", "L-1", "T", "L-4", "T", "L-1", "R4"],
 ["T", "L1", "R2", "T", "L2", "R-1", "T", "L4", "T", "R5"],
 ["T", "L1", "R2", "T", "L-1", "T", "L-4", "T", "L5", "R4"],
 ["T", "L1", "R2", "T", "L4", "R5", "T", "R-4", "T", "L5"],
 ["T", "L1", "R2", "T", "L4", "R5", "T", "R-4", "T", "L-3"],
 ["T", "L1", "R2", "T", "L-1", "T", "L-4", "T", "L2", "R4"],
 ["T", "L1", "R1", "T", "L5", "T", "R5", "T", "L-4", "R-1"],
 ["T", "L1", "T", "L5", "R4", "T", "L-4", "R1", "T", "R4"],
 ["T", "L2", "T", "L3", "R4", "T", "L-4", "R-2", "T", "R-4"],
];
