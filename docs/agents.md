# Let an AI agent prepare your plan

An AI agent such as Claude Code can look at your floor plans and photos and build the plan of your home in Home 3D. It works as you would: it writes a draft, lets Home 3D check it, looks at a drawing of it, compares that with your pictures and corrects what differs. When it is done, the draft waits in the editor. You look at it and import it. Until then nothing changes.

No agent? You can also [copy a prompt into any AI chat](ai-import.md) and paste the answer.

**What you need**

- Home 3D 1.20 or newer.
- An AI agent that can use MCP servers over HTTP (MCP is the common way for agents to use tools), and that can read pictures. Claude Code is one.
- The agent must reach your Home Assistant. On a computer in your own network it does. An agent that runs in the cloud only reaches a Home Assistant that can be opened from the internet.

## 1. Turn it on

In Home Assistant, open **Settings > Devices & services > Home 3D > Configure** and turn on **Let AI agents prepare a plan**. It is off until you do this, and while it is off there is nothing to connect to.

The second switch, **Let AI agents read the names of devices and areas**, is optional. With it the agent can suggest which lamp, door sensor or lock belongs where. The links start unticked: you tick the ones you want when you import. While the switch is off, Home 3D takes every device and area link out of the agent's draft.

## 2. Make a user and a token for the agent

The agent signs in with a long-lived access token. **A token is a key to your Home Assistant, not only to Home 3D.** Whoever has it can do everything its user can do. So give the agent a user of its own, without administrator rights:

1. Open **Settings > People > Users** and add a user, for example "Plan agent". Leave **Administrator** off. Turn on **Local access only** if the agent runs in your own network.
2. In the Home 3D editor, open the settings and add this user to the people who may edit the plan. Keep yourself on the list.
3. Sign in to Home Assistant as the new user, in a private browser window for example. Open the profile (the name at the bottom left), then **Security**, and choose **Create token** under **Long-lived access tokens**.
4. Copy the token. Home Assistant shows it only once. Keep it out of chats, files you share and screenshots.

You can use a token of your own user instead. That is quicker, but then the agent holds a key with all your rights.

## 3. Connect the agent

The address is your Home Assistant address followed by `/api/home_3d/mcp`.

### Claude Code

Put the token in an environment variable, so it does not end up in a file:

```bash
export HOME3D_TOKEN="paste the token here"
claude mcp add --transport http home-3d https://YOUR-HOME-ASSISTANT/api/home_3d/mcp \
  --header "Authorization: Bearer $HOME3D_TOKEN"
```

In PowerShell:

```powershell
$env:HOME3D_TOKEN = "paste the token here"
claude mcp add --transport http home-3d https://YOUR-HOME-ASSISTANT/api/home_3d/mcp --header "Authorization: Bearer $env:HOME3D_TOKEN"
```

Replace `https://YOUR-HOME-ASSISTANT` with the address you open Home Assistant at, with the port if it has one. Claude Code keeps the token in its own settings on your computer. Check the connection with `claude mcp get home-3d`, or type `/mcp` in a session.

### Other agents

Most agents take a JSON block like this one. The names of the keys differ a little from agent to agent, so look in its manual for "MCP server over HTTP" or "streamable HTTP":

```json
{
  "mcpServers": {
    "home-3d": {
      "type": "http",
      "url": "https://YOUR-HOME-ASSISTANT/api/home_3d/mcp",
      "headers": { "Authorization": "Bearer ${HOME3D_TOKEN}" }
    }
  }
}
```

In Claude Code's `.mcp.json`, `${HOME3D_TOKEN}` is filled in from the environment variable. Not every agent does that.

## 4. Ask for your plan

Put the pictures in a folder and start the agent there. The better the pictures, the better the plan:

- A floor plan of each floor, with at least one measurement on it. An estate agent's plan is fine.
- Two or three photos of each room, taken from the corners.
- A photo of the house from each side, for the roof, the windows and the garden.

Then ask, for example:

> Build my home in Home 3D. Use the home-3d tools and read their guide first. The folder "house" has the floor plans (ground.png, first.png) and photos named after the rooms. The living room is 5.20 m wide. Get the rooms, doors and windows of both floors right first: draw each floor and compare it with my plan until they match. Then add the furniture, floor types and colours from the photos. Tell me what you were not sure about, and submit the draft when the check finds no errors.

You can also ask for a part: "Add the furniture of the bedroom from these photos to my current plan."

While it works, Home 3D checks every draft and tells the agent what to correct: rooms that overlap or leave a gap, doors and windows that are on no wall, furniture that goes through a wall or stands in front of a door, and furniture it found by words that may be something else or is stretched far from its own size. The agent's drawing of each floor shows the swing of each door and the pillows at the head of each bed, so it can see when a door or a bed is the wrong way round.

## 5. Look at it and import it

Open the Home 3D editor. The waiting draft is shown there, with who prepared it. Look at the preview and the notes about what the agent was not sure of, choose what to import, and save. Home 3D keeps a restore point of the plan you had.

## What the agent can and cannot do

| It can | It cannot |
|---|---|
| Read the plan you have now: rooms, walls, doors, windows, furniture, colours, roof | Change or save your plan |
| Write, correct, check and draw its own draft | See drafts of other users |
| Search the furniture library | Switch a device or run an action through Home 3D |
| Read names, entity ids and areas of devices, if you turned that on | Read states, cameras, people, trackers, alarm panels or where your home is through Home 3D |

This is what Home 3D gives the agent. The token itself is a key to Home Assistant, so what else the agent could do depends on the rights of its user. That is why a user of its own, without administrator rights, is the better choice.

## Privacy

- Home 3D does not send anything to an AI service. The agent you choose does. It reads your floor plans and photos and sends them to the AI service it works with, and so are the names of rooms and devices it reads here. Read that service's terms, and leave out pictures you do not want to share.
- Photos can show more than the room: letters, screens, faces, keys. Look through them first.
- Home 3D never receives the pictures. The agent only sends back the plan it made from them.
- The draft is kept in Home Assistant until it is imported or cleared, or for 90 days after its last change.
- Home Assistant's log names the user whose agent submitted or cleared a draft, and refused attempts. It never holds the content.

## Take the access away

- Turn **Let AI agents prepare a plan** off. The connection is gone at once.
- Delete the token: profile > **Security** > **Long-lived access tokens**, signed in as the agent's user. Or delete the user.
- Remove the server from the agent: `claude mcp remove home-3d`.

## When it does not work

| What you see | What to do |
|---|---|
| 401 | The token is wrong or was deleted. Make a new one. |
| 403 "not on the list of Home 3D editors" | Add the agent's user to the people who may edit the plan. |
| 403 "web page" | A web page tried to connect from another address. Use an agent that runs as a program. |
| 404 | The option is off, or the address is wrong. It ends in `/api/home_3d/mcp`. |
| 429 | The agent asked too fast. It can go on after a few seconds. |
| The agent does not see the tools | Restart the agent after you add the server. In Claude Code, type `/mcp`. |

For developers: the endpoint speaks the Model Context Protocol over streamable HTTP, without sessions and with plain JSON answers, in the versions 2026-07-28, 2025-11-25, 2025-06-18 and 2025-03-26. The draft format is described in [plan-format.md](plan-format.md).
