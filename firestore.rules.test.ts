/**
 * SIPANGGAR Security Rules Payload-First Specification Matrix (Phase 0).
 * Documents and validates the 12 adversarial "Dirty Dozen" invariants enforced by firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedResult: 'PERMISSION_DENIED';
  enforcedByRuleClause: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Snapshot Read',
    targetPath: '/snapshots/snap-lpj-2026-ref',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'isAuthorizedMember() requires request.auth != null',
  },
  {
    id: 2,
    name: 'Unverified Email Spoof',
    targetPath: '/workspace/config',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'isVerifiedEmail() mandates request.auth.token.email_verified == true',
  },
  {
    id: 3,
    name: 'Unauthorized Google User Read',
    targetPath: '/snapshots/snap-lpj-2026-ref',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'isAuthorizedMember() requires active /members/{uid} & /invites/{inviteId}',
  },
  {
    id: 4,
    name: 'Self-Service Member Creation Without Invite',
    targetPath: '/members/attacker_uid',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'exists(/invites/$(incoming().inviteId)) & email match',
  },
  {
    id: 5,
    name: 'Privilege Escalation on Member Join',
    targetPath: '/members/pimpinan_uid',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'incoming().role == get(/invites/$(incoming().inviteId)).data.role',
  },
  {
    id: 6,
    name: 'Inactive Invite Bypass',
    targetPath: '/snapshots/snap-lpj-2026-ref',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'get(/invites/$(member.inviteId)).data.aktif == true',
  },
  {
    id: 7,
    name: 'Pimpinan Snapshot Tampering',
    targetPath: '/snapshots/snap-tamper',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'allow create, update, delete: if isAdmin()',
  },
  {
    id: 8,
    name: 'Shadow Ghost Field Injection',
    targetPath: '/invites/inv_shadow',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'isValidInvite() checks data.keys().hasOnly([...])',
  },
  {
    id: 9,
    name: 'Invite List Scraping',
    targetPath: '/invites',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'allow list requires existing().email == request.auth.token.email',
  },
  {
    id: 10,
    name: 'PII Directory Snooping',
    targetPath: '/workspace/usersIndex',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'docId == "usersIndex" restricted strictly to isAdmin()',
  },
  {
    id: 11,
    name: 'Path Variable Poisoning',
    targetPath: '/snapshots/invalid$id..poison',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'isValidId(snapshotId) matches ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 12,
    name: 'Client-Forged Timestamp / Immutable Field Mutation',
    targetPath: '/members/pimpinan_uid',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'incoming().createdAt == existing().createdAt && incoming().updatedAt == request.time',
  },
];
