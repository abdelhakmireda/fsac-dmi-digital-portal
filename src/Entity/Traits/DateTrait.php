<?php

namespace App\Entity\Traits;

use Doctrine\ORM\Mapping as ORM;

trait DateTrait
{
    #[ORM\Column]
    private ?\DateTimeImmutable $dateCreation = null;

    #[ORM\Column]
    private ?\DateTimeImmutable $dateModification = null;

    public function getDateCreation(): ?\DateTimeImmutable
    {
        return $this->dateCreation;
    }

    public function getDateModification(): ?\DateTimeImmutable
    {
        return $this->dateModification;
    }

    #[ORM\PrePersist]
    public function initialiserDates(): void
    {
        $maintenant = new \DateTimeImmutable();

        $this->dateCreation ??= $maintenant;
        $this->dateModification ??= $maintenant;
    }

    #[ORM\PreUpdate]
    public function actualiserDateModification(): void
    {
        $this->dateModification = new \DateTimeImmutable();
    }
}