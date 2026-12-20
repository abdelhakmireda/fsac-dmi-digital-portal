<?php

namespace App\Entity\Traits;

use Doctrine\ORM\Mapping as ORM;

trait PublicationTrait
{
    #[ORM\Column(options: ['default' => false])]
    private bool $estPublie = false;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $datePublication = null;

    public function isEstPublie(): bool
    {
        return $this->estPublie;
    }

    public function getDatePublication(): ?\DateTimeImmutable
    {
        return $this->datePublication;
    }

    public function publier(
        ?\DateTimeImmutable $date = null
    ): static {
        $this->estPublie = true;
        $this->datePublication = $date ?? new \DateTimeImmutable();

        return $this;
    }

    public function depublier(): static
    {
        $this->estPublie = false;
        $this->datePublication = null;

        return $this;
    }

    public function estVisible(): bool
    {
        return $this->estPublie
            && $this->datePublication !== null
            && $this->datePublication <= new \DateTimeImmutable();
    }
}