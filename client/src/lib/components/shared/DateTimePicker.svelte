<script lang="ts">
	import { CalendarDays } from '@lucide/svelte';
	import { parseDate, type DateValue } from '@internationalized/date';
	import { cn } from '#lib/utils.js';
	import * as Calendar from '#lib/components/ui/calendar/index.js';
	import { buttonVariants } from '#lib/components/ui/button/button.svelte';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';

	let {
		label,
		value = $bindable(''),
		disabled = false,
		onChange,
	}: {
		label: string;
		value?: string;
		disabled?: boolean;
		onChange?: () => void;
	} = $props();

	let open = $state(false);

	const selectedDate = $derived.by(() => {
		if (!value) return undefined;
		try {
			return parseDate(value.slice(0, 10));
		} catch {
			return undefined;
		}
	});
	const selectedTime = $derived(value.includes('T') ? value.slice(11, 16) : '00:00');
	const triggerLabel = $derived.by(() => {
		if (!value) return 'Wybierz datę i godzinę';
		const date = new Date(value);
		return Number.isNaN(date.getTime())
			? 'Wybierz datę i godzinę'
			: date.toLocaleString('pl-PL', {
					day: '2-digit',
					month: '2-digit',
					year: 'numeric',
					hour: '2-digit',
					minute: '2-digit',
				});
	});

	function selectDate(date: DateValue | undefined) {
		if (!date) return;
		value = `${date.toString()}T${selectedTime}`;
		onChange?.();
	}

	function selectTime(event: Event) {
		if (!(event.currentTarget instanceof HTMLInputElement) || !selectedDate) return;
		value = `${selectedDate.toString()}T${event.currentTarget.value}`;
		onChange?.();
	}
</script>

<div class="grid min-w-0 gap-1.5">
	<span class="text-sm font-medium">{label}</span>
	<Popover.Root bind:open>
		<Popover.Trigger
			class={cn(buttonVariants({ variant: 'outline' }), 'w-full justify-start font-normal')}
			aria-label={`Wybierz ${label}`}
			disabled={disabled}
		>
			<CalendarDays aria-hidden="true" />
			{triggerLabel}
		</Popover.Trigger>
		<Popover.Content class="w-auto p-0" align="start">
			<Calendar.Calendar
				type="single"
				value={selectedDate}
				onValueChange={selectDate}
				locale="pl-PL"
				captionLayout="dropdown"
			/>
			<div class="border-t p-3">
				<label class="flex items-center justify-between gap-3 text-sm font-medium">
					Godzina
					<Input
						type="time"
						step="60"
						class="w-32"
						value={selectedTime}
						oninput={selectTime}
					/>
				</label>
			</div>
		</Popover.Content>
	</Popover.Root>
</div>
