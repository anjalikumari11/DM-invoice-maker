import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '../generated/invoice-bill-client/index.js';
dotenv.config({path:fileURLToPath(new URL('../.env',import.meta.url))});
const db=new PrismaClient();
const groups = [
 ['Batteries','HSN', [['850710','Lead-acid car starter battery'],['850710','Lead-acid truck starter battery'],['850720','Other lead-acid battery'],['850760','Lithium-ion battery'],['850790','Battery parts'],['850440','Battery charger']]],
 ['Car spare parts','HSN', [['271019','Qualifying petroleum-based engine lubricating oil'],['3403','Lubricating preparations'],['842123','Engine oil filter'],['842131','Engine air filter'],['851110','Spark plug'],['851140','Starter motor'],['851150','Alternator'],['870830','Brake pads and brake parts'],['870893','Clutch and clutch parts'],['870880','Shock absorber and suspension parts'],['870891','Radiator'],['401110','Passenger car tyre'],['851240','Windscreen wiper equipment'],['851230','Car horn'],['870810','Car bumper']]],
 ['Car services','SAC', ['General car service','Car repair','Battery installation labour','Battery replacement labour','Engine repair','Brake repair','Clutch repair','Car electrical repair','Oil change labour','Wheel alignment','Wheel balancing','Car AC repair','Car washing and maintenance'].map(name=>['998714',name])]
];
try {
 for(const [category,type,entries] of groups) for(const [code,name] of entries) {
   await db.hsnSacMaster.upsert({where:{code_name:{code,name}},update:{},create:{code,name,type,category,keywords:name,source:'Candidate classification; verify with official GST data and accountant',isVerified:false,gstRate:null}});
 }
 console.log('Candidate HSN/SAC records are ready. All new records are unverified with no GST rate.');
} finally { await db.$disconnect(); }
