import os
import discord
from discord import app_commands
from dotenv import load_dotenv

load_dotenv()

BOT_NAME = "pygdude"
TOKEN = os.getenv("DISCORD_TOKEN")


class PygdudeBot(discord.Client):
    def __init__(self) -> None:
        super().__init__(intents=discord.Intents.default())
        self.tree = app_commands.CommandTree(self)

    async def setup_hook(self) -> None:
        await self.tree.sync()


client = PygdudeBot()


@client.event
async def on_ready() -> None:
    print(f"{BOT_NAME} listo como {client.user} (ID: {client.user.id})")
    await client.change_presence(
        activity=discord.Activity(
            type=discord.ActivityType.listening,
            name="/message",
        )
    )


@client.tree.command(
    name="message",
    description="Envía un mensaje con pygdude al canal actual o a otro canal de texto.",
)
@app_commands.describe(
    texto="Mensaje a enviar",
    canal="Canal de texto opcional (por defecto, el canal actual)",
)
async def message_command(
    interaction: discord.Interaction,
    texto: str,
    canal: discord.TextChannel | None = None,
) -> None:
    destino = canal or interaction.channel

    if destino is None or not isinstance(destino, discord.TextChannel):
        await interaction.response.send_message(
            "Usa este comando en un canal de texto o selecciona un canal válido.",
            ephemeral=True,
        )
        return

    try:
        await destino.send(texto)
    except discord.Forbidden:
        await interaction.response.send_message(
            f"No tengo permiso para enviar mensajes en {destino.mention}.",
            ephemeral=True,
        )
        return
    except discord.HTTPException as exc:
        await interaction.response.send_message(
            f"Error al enviar el mensaje: {exc}",
            ephemeral=True,
        )
        return

    await interaction.response.send_message(
        f"Enviado por **{BOT_NAME}** en {destino.mention}.",
        ephemeral=True,
    )


if __name__ == "__main__":
    if not TOKEN:
        raise RuntimeError("Define la variable de entorno DISCORD_TOKEN antes de ejecutar bot.py")
    client.run(TOKEN)
