import SearchForm from "../components/SearchForm";

export default function Home() {
    return (
        <>
            <section className="bg-brand pb-16 pt-10 text-white">
                <div className="mx-auto max-w-5xl px-4">
                    <h1 className="text-3xl font-bold sm:text-4xl">Book your bus in seconds</h1>
                    <p className="mt-2 max-w-xl text-white/80">
                        Pick your seat on the live seat map, pay securely and get your e-ticket by email.
                    </p>
                </div>
            </section>
            <div className="mx-auto -mt-10 max-w-5xl px-4">
                <SearchForm />
            </div>
        </>
    );
}