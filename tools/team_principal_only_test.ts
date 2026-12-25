import assert from "node:assert/strict";
import { dashboard, permissionsOf } from "../lib/mock-data";
import { initialState, reducer } from "../lib/dashboard-context";
import type { PermissionId } from '../lib/mock-data';

const principal = initialState.members.find(member => member.principal)!;
const staff = initialState.members.find(member => member.id !== principal.id)!;
const staffWithDelegatedTeamRights = {...staff, permissions: ["team.view","team.manage"] as PermissionId[]};
assert.deepEqual(permissionsOf(staffWithDelegatedTeamRights).filter(id=>id.startsWith("team.")),[]);
assert(permissionsOf(principal).includes("team.view"));
const teamIndex=dashboard.nav.findIndex(item=>item.label==="Team");
const nonPrincipalState={...initialState,signedInId:staff.id,members:initialState.members.map(member=>member.id===staff.id?staffWithDelegatedTeamRights:member)};
assert.equal(reducer(nonPrincipalState,{type:"nav",index:teamIndex}).navIndex,nonPrincipalState.navIndex);
assert.equal(reducer(nonPrincipalState,{type:"networkMode",mode:"server"}).networkMode,"solo");
assert.equal(reducer(initialState,{type:"networkMode",mode:"server"}).networkMode,"server");
console.log("OK accès Équipe et sélection du mode réservés au médecin principal");
