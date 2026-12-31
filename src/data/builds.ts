import type { NodeId } from '@/simulation/engine/types';
import type { ArchId } from './architectures';

/** What the infrastructure builder says about each option. */
export const BUILDS: { id: ArchId; name: string; line: string; changes: string[]; stillNeeded: string[]; hypothetical?: string; test: NodeId[] }[] = [
  {
    id: 'single', name: 'One partner bank', line: 'One bank on each side holds and moves the money.',
    changes: ['Fewest parts and the shortest path', 'No second route on either side'], stillNeeded: ['EVC Plus agreement', 'ZAAD agreement', 'A bank on each side', 'A settlement route between them'],
    test: ['salaam', 'zbank', 'gateway', 'settlement', 'zaad'],
  },
  {
    id: 'multi', name: 'Several partner banks', line: 'The routing engine can move to another bank when one stops.',
    changes: ['Two more banks on the EVC Plus side and one on the ZAAD side', 'The routing engine connects to every bank', 'Prepared money is split between them'], stillNeeded: ['A contract with each bank', 'Permission from each wallet to use a second bank', 'Prepared money at every bank'],
    test: ['salaam', 'bank2', 'bank3', 'zbank', 'zbank2', 'routing'],
  },
  {
    id: 'bank', name: 'Own bank', line: 'OneTap runs a licensed bank with its own departments.',
    changes: ['A bank with eight departments replaces the partner that held OneTap’s own money', 'Both wallets’ banks move outside and stay there'], stillNeeded: ['EVC Plus agreement', 'ZAAD agreement', 'Transfers with each wallet’s own bank', 'SIPS membership', 'Separate permission in Somaliland'],
    hypothetical: 'Hypothetical and subject to licensing. No application has been made.', test: ['ownbank', 'd-core', 'd-compliance', 'd-recon', 'salaam', 'zbank', 'evc'],
  },
  {
    id: 'institution', name: 'Licensed payment institution', line: 'OneTap is responsible for the service. A bank still holds the money.',
    changes: ['A licensed entity and a compliance team appear', 'Collected money goes to a safeguarded account at a bank'], stillNeeded: ['The licence itself', 'A bank for the safeguarded account', 'EVC Plus agreement', 'ZAAD agreement'],
    hypothetical: 'Hypothetical and subject to licensing. The right category is not known.', test: ['institution', 'safeguard', 'i-compliance', 'salaam', 'zbank'],
  },
  {
    id: 'network', name: 'Own payment network', line: 'OneTap runs the switch that institutions connect to.',
    changes: ['OneTap Core becomes a network switch', 'A reconciliation engine joins the information layer', 'Room for future participants appears', 'Settlement stays outside, at licensed institutions'], stillNeeded: ['Participants willing to join', 'A settlement arrangement outside the network', 'The Central Bank’s view on a private network beside SIPS'],
    hypothetical: 'Hypothetical. It may need approval as a payment system.', test: ['core', 'ledger', 'recon', 'settlement', 'salaam', 'part1'],
  },
  {
    id: 'hybrid', name: 'Hybrid', line: 'Own technology, two partners per side and licences step by step.',
    changes: ['A backup bank on each side', 'A reconciliation engine across all partners', 'A payment licence shown as a possible later step'], stillNeeded: ['Two bank contracts per side', 'EVC Plus agreement', 'ZAAD agreement', 'A decision on which licence comes next'],
    test: ['salaam', 'bank2', 'zbank', 'zbank2', 'recon', 'institution'],
  },
];
