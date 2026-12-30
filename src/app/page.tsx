import { HowToPlayContent } from './components/HowToPlayContent'
import { Lockup } from './components/Lockup'
import NewRoomForm from './components/NewRoomForm'
import { Panel } from './components/Panel'

export default function Home() {
	return (
		<div className="min-h-screen max-w-[500px]">
			<div className="pt-16 flex flex-col items-center gap-4">
				<Lockup size="large" />
				<NewRoomForm />
				<Panel>
					<h2 className="text-2xl font-bold text-gray-900 mb-6">How it works</h2>
					<HowToPlayContent />
				</Panel>
			</div>
		</div>
	)
}
