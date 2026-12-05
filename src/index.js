require("dotenv").config();
const express = require("express");
const { Client, GatewayIntentBits, Events, REST, Routes, SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers] });
const commands = [
 new SlashCommandBuilder().setName("ping").setDescription("Vérifie que SUPPORT répond."),
 new SlashCommandBuilder().setName("ban").setDescription("Bannit un membre").setDefaultMemberPermissions(PermissionFlagsBits.BanMembers).addUserOption(o=>o.setName("membre").setDescription("Membre").setRequired(true)).addStringOption(o=>o.setName("raison").setDescription("Motif")),
 new SlashCommandBuilder().setName("kick").setDescription("Expulse un membre").setDefaultMemberPermissions(PermissionFlagsBits.KickMembers).addUserOption(o=>o.setName("membre").setDescription("Membre").setRequired(true)).addStringOption(o=>o.setName("raison").setDescription("Motif")),
 new SlashCommandBuilder().setName("service").setDescription("Prise ou fin de service RP").addStringOption(o=>o.setName("action").setDescription("Action").setRequired(true).addChoices({name:"Prise",value:"Prise de service"},{name:"Fin",value:"Fin de service"})).addStringOption(o=>o.setName("unite").setDescription("Unité"))
].map(c=>c.toJSON());

if (process.env.DISCORD_TOKEN) {
 client.once(Events.ClientReady, async ready => {
  console.log("SUPPORT connecté :", ready.user.tag);
  if (!process.env.DISCORD_CLIENT_ID || !process.env.GUILD_ID) {
   console.error("DISCORD_CLIENT_ID et GUILD_ID sont nécessaires pour enregistrer les commandes.");
   return;
  }
  try { await new REST({version:"10"}).setToken(process.env.DISCORD_TOKEN).put(Routes.applicationGuildCommands(process.env.DISCORD_CLIENT_ID, process.env.GUILD_ID), {body:commands}); console.log("Commandes enregistrées."); }
  catch(e) { console.error("Enregistrement commandes:", e); }
 });
 client.on(Events.InteractionCreate, async i => {
  if (!i.isChatInputCommand()) return;
  try {
   if (i.commandName==="ping") return i.reply({content:"🏓 SUPPORT est opérationnel.",ephemeral:true});
   if (i.commandName==="ban" || i.commandName==="kick") {
    const user=i.options.getUser("membre"), reason=i.options.getString("raison")||"Aucun motif";
    const member=await i.guild.members.fetch(user.id);
    if (i.commandName==="ban") { if(!member.bannable) return i.reply({content:"Hiérarchie des rôles insuffisante.",ephemeral:true}); await member.ban({reason}); }
    else { if(!member.kickable) return i.reply({content:"Hiérarchie des rôles insuffisante.",ephemeral:true}); await member.kick(reason); }
    return i.reply({content:user.tag+" sanctionné. Motif : "+reason,ephemeral:true});
   }
   if (i.commandName==="service") return i.reply({embeds:[new EmbedBuilder().setColor(0x5865F2).setTitle(i.options.getString("action")).addFields({name:"Agent",value:i.user.tag},{name:"Unité",value:i.options.getString("unite")||"Non précisée"}).setTimestamp()]});
  } catch(e) { console.error(e); const p={content:"Erreur : vérifie les permissions et la hiérarchie des rôles.",ephemeral:true}; if(i.replied||i.deferred) await i.followUp(p).catch(()=>{}); else await i.reply(p).catch(()=>{}); }
 });
 client.login(process.env.DISCORD_TOKEN).catch(e=>console.error("Connexion Discord impossible :",e.message));
} else {
 console.warn("DISCORD_TOKEN absent : le panneau web démarre, mais le bot Discord reste hors ligne.");
}

const app=express();
app.get("/",(req,res)=>res.send('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>SUPPORT</title><style>body{background:#10131c;color:#eef;font:16px Arial;max-width:850px;margin:50px auto;padding:20px}.card{background:#1b2030;border:1px solid #35405a;border-radius:16px;padding:24px}a{color:#9ba8ff}.muted{color:#aab3c8}</style><div class="card"><h1>SUPPORT — Panel</h1><p class="muted">Administration Discord & RolePlay</p><h2>État du bot : '+(client.isReady()?'Connecté':'En attente du jeton Discord')+'</h2><p>Commandes prévues : /ping, /ban, /kick, /service.</p><p class="muted">Panneau de suivi — accès public en lecture seule.</p></div></html>'));
app.get("/health",(req,res)=>res.json({ok:true,bot:client.isReady()}));
app.listen(process.env.PORT||3000,"0.0.0.0",()=>console.log("Panel web démarré."));
