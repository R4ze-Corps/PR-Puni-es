import { Command } from "#base";
import { ApplicationCommandOptionType, ApplicationCommandType, PermissionFlagsBits, ChannelType, EmbedBuilder } from "discord.js";
import { registerWarning, getWarningCount, configCentral, extractMemberId } from "#functions";

const WARN_ROLES = [
    configCentral.cargos.advertencia1,
    configCentral.cargos.advertencia2,
    configCentral.cargos.advertencia3
];

export default new Command({
    name: "warn",
    description: "Aplicar advertência a um membro",
    type: ApplicationCommandType.ChatInput,
    defaultMemberPermissions: ["ModerateMembers"],
    options: [
        {
            name: "usuário",
            description: "Membro que será advertido",
            type: ApplicationCommandOptionType.User,
            required: true
        },
        {
            name: "motivo",
            description: "Motivo da advertência",
            type: ApplicationCommandOptionType.String,
            required: true
        }
    ],
    async run(interaction: any) {
        try {
            const { guild, options, user: moderator } = interaction;
            if (!guild) return;

            const target = options.getUser("usuário", true);
            const reason = options.getString("motivo", true);

            if (target.id === moderator.id) {
                await interaction.reply({ content: "❌ Você não pode advertir a si mesmo.", flags: ["Ephemeral"] });
                return;
            }

            const member = await guild.members.fetch(target.id).catch(() => null);
            if (!member) {
                await interaction.reply({ content: "❌ Membro não encontrado no servidor.", flags: ["Ephemeral"] });
                return;
            }

            const memberRoles = member.roles.cache;
            let currentLevel = 0;

            if (memberRoles.has(WARN_ROLES[2])) {
                await interaction.reply({ content: `❌ ${target} já atingiu o limite máximo de advertências (3/3).`, flags: ["Ephemeral"] });
                return;
            } else if (memberRoles.has(WARN_ROLES[1])) {
                currentLevel = 2;
            } else if (memberRoles.has(WARN_ROLES[0])) {
                currentLevel = 1;
            }

            const roleToAdd = WARN_ROLES[currentLevel];
            if (!roleToAdd) {
                await interaction.reply({ content: "❌ Erro: cargo de advertência não configurado.", flags: ["Ephemeral"] });
                return;
            }

            const warnRole = guild.roles.cache.get(roleToAdd);
            if (!warnRole) {
                await interaction.reply({ content: "❌ Cargo de advertência não encontrado no servidor.", flags: ["Ephemeral"] });
                return;
            }

            await member.roles.add(roleToAdd, `Advertência ${currentLevel + 1} - ${reason}`);

            await registerWarning(guild.id, target.id, moderator.id, reason);
            const warnCount = await getWarningCount(guild.id, target.id);

            const memberId = extractMemberId(member);
            const now = new Date();
            const dateStr = now.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
            const timeStr = now.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

            const warnLabels = ["1ª", "2ª", "3ª"];

            const logEmbed = new EmbedBuilder()
                .setColor("#2b2d31")
                .setTitle("⚠️ REGISTRO DE PUNIÇÃO")
                .setFields(
                    { name: "📋 INFORMAÇÕES DO USUÁRIO", value: `**Membro:** ${target}\n**ID:** ${memberId}`, inline: false },
                    { name: "⚖️ DETALHES DA INFRAÇÃO", value: `**Tipo:** <@&${roleToAdd}>\n**Motivo:** ${reason}`, inline: false },
                    { name: "👤 RESPONSÁVEL APLICADOR", value: `**Responsável:** ${moderator}\n**Data:** *${dateStr} às ${timeStr}*`, inline: false }
                )
                .setFooter({ text: `Este log foi gerado automaticamente pelo Ecossistema • ONE` });

            const logChannel = guild.channels.cache.get("1501057903036072069");
            if (logChannel?.type === ChannelType.GuildText) {
                await logChannel.send({ embeds: [logEmbed] });
            }

            await interaction.reply({
                content: `✅ **${target.tag}** recebeu **${warnLabels[currentLevel]} advertência**!\nCargo <@&${roleToAdd}> aplicado. **Motivo:** ${reason}`,
                flags: ["Ephemeral"]
            });
        } catch (err) {
            console.error(`[Warn] erro:`, err);
            if (!interaction.replied) {
                await interaction.reply({ content: "❌ Erro ao aplicar advertência.", flags: ["Ephemeral"] });
            }
        }
    }
});
