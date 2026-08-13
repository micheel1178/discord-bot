require('dotenv').config();
const express = require('express');
const { Client, GatewayIntentBits, Partials, EmbedBuilder, SlashCommandBuilder, REST, Routes } = require('discord.js');

// -------------------------------------------------------------
// 1. 7/24 AKTİF KALMASI İÇİN WEB SUNUCUSU (Render/Glitch İçin)
// -------------------------------------------------------------
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
    res.send('🔥 Bot 7/24 aktif olarak çalışıyor!');
});

app.listen(PORT, () => {
    console.log(`🌐 Web sunucusu ${PORT} portunda başlatıldı.`);
});

// -------------------------------------------------------------
// 2. DISCORD BOT AYARLARI
// -------------------------------------------------------------
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Channel]
});

// Slash Komutları (/start ve /stop)
const commands = [
    new SlashCommandBuilder()
        .setName('start')
        .setDescription('Görev bildirim formunu başlatır.'),
    new SlashCommandBuilder()
        .setName('stop')
        .setDescription('Devam eden formu iptal eder.')
].map(command => command.toJSON());

client.once('ready', async () => {
    console.log(`🔥 ${client.user.tag} aktif! Bot hazır.`);

    const rest = new REST({ version: '10' }).setToken(process.env.BOT_TOKEN);
    try {
        await rest.put(
            Routes.applicationCommands(client.user.id),
            { body: commands },
        );
        console.log('✅ Slash komutları (/start ve /stop) Discorda yüklendi.');
    } catch (error) {
        console.error('Komut yükleme hatası:', error);
    }
});

// -------------------------------------------------------------
// 3. KOMUT VE MESAJ DİNLEYİCİSİ
// -------------------------------------------------------------
client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    // /stop komutu tek başına atılırsa
    if (interaction.commandName === 'stop') {
        return interaction.reply('🛑 Zaten aktif doldurduğun bir form yok. Başlatmak için `/start` yazabilirsin.');
    }

    // /start komutu atılırsa
    if (interaction.commandName === 'start') {
        if (interaction.guildId) {
            return interaction.reply({ content: '❌ Bu komutu sadece **DM (Özel Mesaj)** üzerinden kullanabilirsin!', ephemeral: true });
        }

        await interaction.reply('⚡ **Görev Veri Girişi Başlatıldı!**\n*(İptal etmek istersen istediğin an `/stop` yazabilirsin.)*\n\n👉 **1. Hedef Şahıs kimdir?**');

        const filter = m => m.author.id === interaction.user.id;
        const collector = interaction.channel.createMessageCollector({ filter, time: 300000 }); // 5 dakika süre

        const cevaplar = {};
        let adim = 0;

        collector.on('collect', async m => {
            // Kullanıcı /stop yazarsa iptal et
            if (m.content.toLowerCase() === '/stop') {
                collector.stop('iptal');
                return;
            }

            adim++;

            if (adim === 1) {
                cevaplar.hedef = m.content;
                await interaction.followUp('🎯 **2. Amaç nedir?**');
            } else if (adim === 2) {
                cevaplar.amac = m.content;
                await interaction.followUp('📌 **3. Sonuç ne oldu?**');
            } else if (adim === 3) {
                cevaplar.sonuc = m.content;
                await interaction.followUp('📊 **4. Başarı Yüzdesi nedir? (Örn: %85)**');
            } else if (adim === 4) {
                cevaplar.basari = m.content;
                collector.stop('tamamlandi');
            }
        });

        collector.on('end', async (collected, reason) => {
            if (reason === 'tamamlandi') {
                await interaction.followUp('✅ Tüm bilgiler alındı! Rapor kanala gönderiliyor...');

                // Havalı Embed Kartı
                const embed = new EmbedBuilder()
                    .setColor('#FF0033')
                    .setTitle('🚨 YENİ GÖREV BİLDİRİMİ')
                    .setDescription('───────────⚡───────────')
                    .addFields(
                        { name: '👤 Hedef Şahıs', value: `\`\`\`${cevaplar.hedef}\`\`\``, inline: true },
                        { name: '🎯 Amaç', value: `\`\`\`${cevaplar.amac}\`\`\``, inline: true },
                        { name: '📊 Başarı Yüzdesi', value: `\`\`\`${cevaplar.basari}\`\`\``, inline: true },
                        { name: '📌 Sonuç', value: `\`\`\`${cevaplar.sonuc}\`\`\``, inline: false }
                    )
                    .setThumbnail(interaction.user.displayAvatarURL())
                    .setFooter({ text: `Raporlayan: ${interaction.user.tag}`, iconURL: interaction.user.displayAvatarURL() })
                    .setTimestamp();

                try {
                    const hedefKanal = await client.channels.fetch(process.env.KANAL_ID);
                    if (hedefKanal) {
                        await hedefKanal.send({ embeds: [embed] });
                    }
                } catch (err) {
                    console.error('Kanal Hatası:', err);
                    await interaction.followUp('❌ Mesaj kanala gönderilemedi. Kanal ID ve yetkileri kontrol et!');
                }
            } else if (reason === 'iptal') {
                await interaction.followUp('🛑 **İşlem iptal edildi.** Yeniden başlatmak için `/start` yazabilirsin.');
            } else {
                await interaction.followUp('⏰ Süre doldu, işlem iptal edildi.');
            }
        });
    }
});

client.login(process.env.BOT_TOKEN);