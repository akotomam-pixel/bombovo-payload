'use client'

import { useMemo, useState, useEffect, useRef, Suspense } from 'react'
import posthog from 'posthog-js'
import { useSearchParams } from 'next/navigation'
import TopBar from '@/components/TopBar'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import WaveDivider from '@/components/WaveDivider'
import CampFilter from '@/components/CampFilter'
import CampCard from '@/components/CampCard'
import LetneTaborHero from '@/components/LetneTaborHero'
import type { Camp } from '@/lib/campsData'

interface HeroData {
  headline: string
  body: string
  photos: { url: string }[]
}

interface Props {
  camps: Camp[]
  heroData: HeroData
}

function CampsContent({ camps, heroData }: Props) {
  const searchParams = useSearchParams()
  const [selectedAge, setSelectedAge] = useState('all')
  const [selectedType, setSelectedType] = useState('all')
  const [selectedDate, setSelectedDate] = useState('all')

  useEffect(() => {
    const age = searchParams.get('age')
    const type = searchParams.get('type')
    const date = searchParams.get('date')
    if (age) setSelectedAge(age)
    if (type) setSelectedType(type)
    if (date) setSelectedDate(date)
  }, [searchParams])

  // PostHog: which filter was changed, to what, and how many camps were left
  const lastFilters = useRef<{ age: string; type: string; date: string } | null>(null)
  const handleClearFilters = () => {
    try { posthog.capture('camp_list_filters_cleared') } catch {}
    setSelectedAge('all')
    setSelectedType('all')
    setSelectedDate('all')
  }

  const filteredCamps = useMemo(() => {
    return camps
      .filter((camp) => {
        if (selectedAge !== 'all') {
          const age = Number(selectedAge)
          const [campMinAge, campMaxAge] = camp.ageRange
          if (age < campMinAge || age > campMaxAge) return false
        }
        if (selectedType !== 'all') {
          if (!camp.displayTypes.includes(selectedType)) return false
        }
        if (selectedDate !== 'all') {
          if (!camp.dates.includes(selectedDate)) return false
        }
        return true
      })
      // Off-season camps sink to the bottom; order is otherwise preserved.
      .sort((a, b) => Number(a.poSezone ?? false) - Number(b.poSezone ?? false))
  }, [camps, selectedAge, selectedType, selectedDate])

  useEffect(() => {
    const now = { age: selectedAge, type: selectedType, date: selectedDate }
    const prev = lastFilters.current
    lastFilters.current = now
    if (!prev) return
    const changed = (Object.keys(now) as (keyof typeof now)[]).filter((k) => now[k] !== prev[k])
    if (!changed.length) return
    try {
      for (const k of changed) {
        posthog.capture('camp_list_filter_changed', {
          filter: k === 'age' ? 'vek' : k === 'type' ? 'typ' : 'termín',
          value: now[k],
          age_filter: now.age,
          type_filter: now.type,
          date_filter: now.date,
          camps_shown: filteredCamps.length,
        })
      }
      sessionStorage.setItem('t27_list_filters', JSON.stringify(now))
    } catch {}
  }, [selectedAge, selectedType, selectedDate, filteredCamps.length])

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <TopBar />
      <Header />

      {/* Hero section with carousel */}
      <LetneTaborHero
        headline={heroData.headline}
        body={heroData.body}
        photos={heroData.photos}
      />

      <main className="flex-grow bg-white">
        <section className="py-12">
          <div className="max-w-[1440px] mx-auto">
            <div className="flex gap-0">
              {/* Filter Panel - desktop */}
              <div className="hidden lg:block w-full lg:w-[20%] flex-shrink-0 pl-6">
                <CampFilter
                  selectedAge={selectedAge}
                  selectedType={selectedType}
                  selectedDate={selectedDate}
                  onAgeChange={setSelectedAge}
                  onTypeChange={setSelectedType}
                  onDateChange={setSelectedDate}
                  onClearFilters={handleClearFilters}
                />
              </div>

              {/* Camp Cards */}
              <div className="w-full lg:w-[80%] pl-6 pr-6">
                {/* Filter Panel - mobile */}
                <div className="lg:hidden mb-8">
                  <CampFilter
                    selectedAge={selectedAge}
                    selectedType={selectedType}
                    selectedDate={selectedDate}
                    onAgeChange={setSelectedAge}
                    onTypeChange={setSelectedType}
                    onDateChange={setSelectedDate}
                    onClearFilters={handleClearFilters}
                  />
                </div>

                <div className="mb-8">
                  <p className="text-lg text-gray-600">
                    Zobrazuje sa{' '}
                    <span className="font-bold text-bombovo-dark">{filteredCamps.length}</span> z{' '}
                    <span className="font-bold text-bombovo-dark">{camps.length}</span> táborov
                  </p>
                </div>

                {filteredCamps.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {filteredCamps.map((camp, index) => (
                      <CampCard
                        key={camp.id}
                        id={camp.id}
                        name={camp.name}
                        age={camp.age}
                        types={camp.types}
                        displayTypes={camp.displayTypes}
                        price={camp.price}
                        originalPrice={camp.originalPrice}
                        index={index}
                        description={camp.description}
                        image={camp.image}
                        image2={camp.image2}
                        image2Pos={camp.image2Pos}
                        poSezone={camp.poSezone}
                        pripravujeme={camp.pripravujeme}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-20">
                    <p className="text-2xl text-gray-500 mb-4">
                      Nenašli sa žiadne tábory podľa vašich filtrov
                    </p>
                    <button
                      onClick={handleClearFilters}
                      className="px-8 py-4 bg-bombovo-yellow text-bombovo-dark font-bold text-lg rounded-3xl hover:translate-y-0.5 transition-transform duration-150"
                    >
                      Vymazať filtre
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default function CampsClient({ camps, heroData }: Props) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex flex-col bg-white">
          <TopBar />
          <Header />
          <main className="flex-grow flex items-center justify-center">
            <p className="text-2xl text-gray-500">Načítavam...</p>
          </main>
          <Footer />
        </div>
      }
    >
      <CampsContent camps={camps} heroData={heroData} />
    </Suspense>
  )
}
