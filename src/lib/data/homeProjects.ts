export type FeaturedProject = {
	title: string;
	description: string;
	image: string;
	technologies: string[];
	liveUrl?: string;
	store?: { googlePlay?: string; appStore?: string };
};

export type ToolProject = {
	title: string;
	description: string;
	image: string;
	href: string;
	linkLabel: string;
};

export type LabProject = {
	title: string;
	href?: string;
};

export const featuredProjects: FeaturedProject[] = [
	{
		title: 'Ridewealth Assistant',
		description:
			'Financial tracking for rideshare drivers — earnings, expenses, and mileage in one Flutter app.',
		image: '/images/rwa.png',
		technologies: ['Flutter', 'Firebase', 'iOS', 'Android'],
		liveUrl: 'https://ridewealthassistant.com/marketing/',
		store: {
			googlePlay:
				'https://play.google.com/store/apps/details?id=com.ridewealthassistant.app&hl=en_US',
			appStore: 'https://apps.apple.com/us/app/ridewealth-assistant/id6670771727'
		}
	},
	{
		title: 'Conclavium',
		description:
			'Finance and administration for KofC councils and assemblies — programs, reimbursements, and audit-ready reports.',
		image: '/images/conclavium.png',
		technologies: ['Flutter', 'Supabase', 'iOS', 'Android'],
		liveUrl: 'https://conclavium.app',
		store: {
			googlePlay: 'https://play.google.com/store/apps/details?id=com.conclavium.app&hl=en_US',
			appStore: 'https://apps.apple.com/us/app/conclavium/id6763437133'
		}
	},
	{
		title: 'Twisted Fortunes',
		description: 'Darkly humorous fortune-cookie game with optional ads for extra fortunes.',
		image: '/images/twistedfortune.png',
		technologies: ['Flame', 'Android', 'iOS'],
		store: {
			googlePlay: 'https://play.google.com/store/apps/details?id=com.daddoodev.twistedfortunes',
			appStore: 'https://apps.apple.com/us/app/twisted-fortunes/id6756530267'
		}
	},
	{
		title: 'Bottled Star',
		description:
			'A fusion game of sealed stars. Inject nuclei, climb to iron, and choose how your star ends.',
		image: '/images/bottledstar.png',
		technologies: ['Flame', 'Firebase', 'iOS', 'Android'],
		liveUrl: 'https://daddoodev.pro/bottledstar',
		store: {
			googlePlay: 'https://play.google.com/store/apps/details?id=pro.daddoodev.bottledstar',
			appStore: 'https://apps.apple.com/us/app/bottled-star-fusion-game/id6798914010'
		}
	},
	{
		title: 'Daily Company',
		description:
			"Daily spiritual reading with one saint at a time. Choose a house — today's reading is already waiting.",
		image: '/images/dailycompany.png',
		technologies: ['Flutter', 'iOS', 'Android'],
		liveUrl: 'https://daddoodev.pro/dailycompany',
		store: {
			googlePlay: 'https://play.google.com/store/apps/details?id=pro.daddoodev.dailycompany',
			appStore: 'https://apps.apple.com/us/app/daily-company/id6804503930'
		}
	},
	{
		title: 'My Prayer Cards',
		description:
			'Digitize the prayer cards you already own — scan the art, OCR the prayer, and keep a private library on your phone.',
		image: '/images/myprayercards.png',
		technologies: ['Flutter', 'Firebase', 'iOS', 'Android'],
		liveUrl: 'https://daddoodev.pro/myprayercards',
		store: {
			googlePlay: 'https://play.google.com/store/apps/details?id=dev.daddoodev.myprayercards',
			appStore: 'https://apps.apple.com/us/app/my-prayer-cards/id6780271697'
		}
	}
];

export const toolProjects: ToolProject[] = [
	{
		title: 'Zivora',
		description: 'Sentry integration with AI-powered debugging inside VS Code.',
		image: '/images/zivora.png',
		href: 'https://marketplace.visualstudio.com/items?itemName=DaddooDev.zivora',
		linkLabel: 'VS Code Marketplace'
	},
	{
		title: 'NotchList',
		description: 'Local-first Explorer task list with MCP and Add to Chat.',
		image: '/images/notchlist.png',
		href: 'https://marketplace.visualstudio.com/items?itemName=DaddooDev.notchlist',
		linkLabel: 'VS Code Marketplace'
	},
	{
		title: 'AddASaint',
		description: 'Saint invocations in project files with correct comment syntax.',
		image: '/images/adddasaint.png',
		href: 'https://marketplace.visualstudio.com/items?itemName=DaddooDev.addasaint',
		linkLabel: 'VS Code Marketplace'
	},
	{
		title: 'SecretKeeper',
		description: 'Secure local storage for API keys and credentials.',
		image: '/images/secretkeeper.png',
		href: 'https://open-vsx.org/extension/DaddooDev/secretkeeper',
		linkLabel: 'Open VSX'
	}
];

export const labProjects: LabProject[] = [
	{ title: 'Cryptid Data Bureau', href: '/cryptid' },
	{ title: 'ChronoCluster', href: '/clocks' },
	{ title: 'Lectionary Map', href: '/lectionary' },
	{ title: 'QR Generator', href: '/qr-generator' },
	{ title: 'Ruled', href: '/ruled' },
	{ title: 'Stock Market Game', href: 'https://marketgame-3e924.firebaseapp.com/' },
	{ title: 'Inspiration by Simpsons', href: 'https://shawnmcpeek.github.io/simpsonsquotes/' },
	{ title: 'TopMath', href: 'https://topmath.netlify.app/' },
	{ title: 'New Horizons Landscaping', href: 'https://newhorizonsnativelandscaping.netlify.app/' },
	{ title: '303-Vinyl' },
	{ title: 'Otto & Furiends' }
];
