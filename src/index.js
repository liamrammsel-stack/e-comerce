require("dotenv").config();
const express = require("express");
const session = require("express-session");
const crypto = require("node:crypto");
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
  console.log("SUPPORT connecté :",ready.user.tag);
  try { await new REST({version:"10"}).setToken(process.env.DISCORD_TOKEN).put(Routes.applicationGuildCommands(process.env.DISCORD_CLIENT_ID,process.env.GUILD_ID),{body:commands}); console.log("Commandes enregistrées."); }
  catch(e){console.error("Enregistrement commandes:",e);}
 });
 client.on(Events.InteractionCreate,async i=>{
  if(!i.isChatInputCommand()) return;
  try {
   if(i.commandName==="ping") return i.reply({content:"🏓 SUPPORT est opérationnel.",ephemeral:true});
   if(i.commandName==="ban"||i.commandName==="kick"){
    const user=i.options.getUser("membre"),reason=i.options.getString("raison")||"Aucun motif",member=await i.guild.members.fetch(user.id);
    if(i.commandName==="ban"){if(!member.bannable)return i.reply({content:"Hiérarchie des rôles insuffisante.",ephemeral:true});await member.ban({reason});}
    else {if(!member.kickable)return i.reply({content:"Hiérarchie des rôles insuffisante.",ephemeral:true});await member.kick(reason);}
    return i.reply({content:user.tag+" sanctionné. Motif : "+reason,ephemeral:true});
   }
   if(i.commandName==="service") return i.reply({embeds:[new EmbedBuilder().setColor(0x5865F2).setTitle(i.options.getString("action")).addFields({name:"Agent",value:i.user.tag},{name:"Unité",value:i.options.getString("unite")||"Non précisée"}).setTimestamp()]});
  } catch(e){console.error(e);const p={content:"Erreur : vérifie les permissions et la hiérarchie des rôles.",ephemeral:true};if(i.replied||i.deferred)await i.followUp(p).catch(()=>{});else await i.reply(p).catch(()=>{});}
 });
 client.login(process.env.DISCORD_TOKEN).catch(e=>console.error("Connexion Discord impossible :",e.message));
} else console.warn("DISCORD_TOKEN absent : bot hors ligne.");

const app=express();
app.set("trust proxy",1);
app.use(express.urlencoded({extended:false,limit:"20kb"}));
app.use(session({name:"support.admin",secret:process.env.SESSION_SECRET||process.env.ADMIN_PASSWORD||"temporary-session-secret-change-me",resave:false,saveUninitialized:false,cookie:{httpOnly:true,secure:"auto",sameSite:"strict",maxAge:8*60*60*1000}}));
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const page=(title,body)=>'<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+' — SUPPORT</title><style>*{box-sizing:border-box}body{margin:0;background:#0b1020;color:#eef2ff;font:15px Arial}.wrap{max-width:1100px;margin:auto;padding:28px 18px}.top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:24px}.brand{font-size:22px;font-weight:800}.muted{color:#9ba8c7}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}.row{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}.card{background:#151d32;border:1px solid #293653;border-radius:14px;padding:20px;margin-bottom:15px}.stat{font-size:26px;font-weight:800;margin-top:8px}.pill{display:inline-block;padding:7px 12px;border-radius:20px;background:#193c31;color:#83f0bd}.off{background:#44252d;color:#ff9eaa}input,select,textarea{width:100%;padding:12px;border-radius:9px;border:1px solid #3a4969;background:#0d1528;color:#fff;margin:7px 0 14px}button,.btn{border:0;border-radius:9px;background:#6578ed;color:white;padding:11px 15px;font-weight:700;cursor:pointer;text-decoration:none;display:inline-block}button.danger{background:#a83c51}label{color:#b8c5e2;font-size:13px}.notice{padding:12px;border-radius:9px;background:#243451;margin-bottom:16px}.small{font-size:12px;color:#91a0c0}h1,h2{margin-top:0}</style></head><body><main class="wrap">'+body+'</main></body></html>';
const login=msg=>page("Connexion",'<div style="max-width:430px;margin:9vh auto"><section class="card"><div class="brand">🛡️ SUPPORT</div><p class="muted">Panel de gestion Discord</p>'+(msg?'<div class="notice">'+esc(msg)+'</div>':'')+'<form method="post" action="/login"><label>Mot de passe administrateur</label><input type="password" name="password" required autofocus><button style="width:100%">Se connecter</button></form><p class="small">Accès réservé aux administrateurs autorisés.</p></section></div>');
const auth=(req,res,next)=>req.session?.admin?next():res.redirect("/login");
app.get("/login",(req,res)=>res.send(login("")));
app.post("/login",(req,res)=>{
 const expected=process.env.ADMIN_PASSWORD||"",given=String(req.body.password||"");
 if(expected.length<12)return res.status(503).send(login("Configure ADMIN_PASSWORD dans Render (12 caractères minimum)."));
 const a=Buffer.from(given),b=Buffer.from(expected);
 if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(401).send(login("Mot de passe incorrect."));
 req.session.regenerate(err=>{if(err)return res.status(500).send(login("Erreur de session."));req.session.admin=true;res.redirect("/");});
});
app.post("/logout",auth,(req,res)=>req.session.destroy(()=>res.redirect("/login")));

app.get("/",auth,async(req,res)=>{
 let guild=null,channels=[];
 if(client.isReady()&&process.env.GUILD_ID){try{guild=await client.guilds.fetch(process.env.GUILD_ID);await guild.fetch();channels=[...(await guild.channels.fetch()).values()].filter(c=>c&&c.isTextBased()&&c.guild).sort((a,b)=>a.name.localeCompare(b.name));}catch(e){console.error("Lecture serveur:",e.message);}}
 const status=client.isReady()?'<span class="pill">Connecté</span>':'<span class="pill off">Hors ligne</span>';
 const opts=channels.map(c=>'<option value="'+esc(c.id)+'">#'+esc(c.name)+'</option>').join("");
 const body='<header class="top"><div><div class="brand">🛡️ SUPPORT / Gestion</div><div class="muted">Administration de ton serveur Discord</div></div><form method="post" action="/logout"><button class="danger">Déconnexion</button></form></header>'+
 '<div class="grid"><section class="card"><div class="muted">État du bot</div><div class="stat">'+status+'</div></section><section class="card"><div class="muted">Serveur Discord</div><div class="stat" style="font-size:20px">'+esc(guild?.name||"Non accessible")+'</div></section><section class="card"><div class="muted">Membres</div><div class="stat">'+(guild?.memberCount??"—")+'</div></section><section class="card"><div class="muted">Salons</div><div class="stat">'+(channels.length||"—")+'</div></section></div>'+
 (!client.isReady()?'<div class="notice">Le bot est hors ligne. Vérifie le token Discord dans Render.</div>':'')+
 '<div class="row"><section class="card"><h2>Modération</h2><form method="post" action="/moderate"><label>ID Discord du membre</label><input name="userId" placeholder="ID du membre" required><label>Motif</label><input name="reason" maxlength="400" placeholder="Motif de la sanction"><label>Action</label><select name="action"><option value="kick">Expulser</option><option value="ban">Bannir</option></select><button class="danger">Appliquer la sanction</button></form><p class="small">Les permissions du bot sont vérifiées par Discord.</p></section>'+
 '<section class="card"><h2>Envoyer une annonce</h2><form method="post" action="/announce"><label>Salon</label><select name="channelId" required>'+opts+'</select><label>Message</label><textarea name="message" rows="5" maxlength="1800" required placeholder="Ton annonce..."></textarea><button '+(channels.length?'':'disabled')+'>Envoyer</button></form></section></div>'+
 '<section class="card"><h2>Commandes Discord</h2><p><b>/ping</b> — état du bot &nbsp; <b>/ban</b> — bannir &nbsp; <b>/kick</b> — expulser &nbsp; <b>/service</b> — prise/fin de service RP</p></section>';
 res.send(page("Gestion",body));
});
app.post("/moderate",auth,async(req,res)=>{
 try{
  if(!client.isReady())throw new Error("Le bot est hors ligne.");
  const guild=await client.guilds.fetch(process.env.GUILD_ID),id=String(req.body.userId||"").trim();
  if(!/^\d{17,20}$/.test(id))throw new Error("Identifiant Discord invalide.");
  const reason=String(req.body.reason||"Action depuis le panel SUPPORT").slice(0,400);
  if(req.body.action==="ban")await guild.members.ban(id,{reason});
  else if(req.body.action==="kick"){const m=await guild.members.fetch(id);if(!m.kickable)throw new Error("Le bot ne peut pas expulser ce membre.");await m.kick(reason);}
  else throw new Error("Action inconnue.");
  res.send(page("Action effectuée",'<section class="card"><h2>✅ Action effectuée</h2><p>'+esc(req.body.action==="ban"?"Membre banni":"Membre expulsé")+' : '+esc(id)+'</p><p>Motif : '+esc(reason)+'</p><a class="btn" href="/">Retour au panel</a></section>'));
 }catch(e){res.status(400).send(page("Erreur",'<section class="card"><h2>Action impossible</h2><p>'+esc(e.message)+'</p><a class="btn" href="/">Retour au panel</a></section>'));}
});
app.post("/announce",auth,async(req,res)=>{
 try{
  if(!client.isReady())throw new Error("Le bot est hors ligne.");
  const ch=await client.channels.fetch(String(req.body.channelId||""));
  if(!ch||!ch.isTextBased()||!ch.guild)throw new Error("Salon introuvable.");
  const msg=String(req.body.message||"").trim();if(!msg||msg.length>1800)throw new Error("Message vide ou trop long.");
  await ch.send({content:msg,allowedMentions:{parse:[]}});
  res.send(page("Annonce envoyée",'<section class="card"><h2>✅ Annonce envoyée</h2><p>Publié dans #'+esc(ch.name)+'.</p><a class="btn" href="/">Retour au panel</a></section>'));
 }catch(e){res.status(400).send(page("Erreur",'<section class="card"><h2>Envoi impossible</h2><p>'+esc(e.message)+'</p><a class="btn" href="/">Retour au panel</a></section>'));}
});
app.get("/health",(req,res)=>res.json({ok:true,bot:client.isReady()}));
app.listen(process.env.PORT||3000,"0.0.0.0",()=>console.log("Panel web démarré."));
